import { Inject, Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, eq, ne } from 'drizzle-orm';
import { Clock } from '../../../clock/clock.js';
import type { Database } from '../../../database/database.module.js';
import { isUniqueViolation } from '../../../database/errors.js';
import { accounts } from '../../accounts/shell/db/accounts.table.js';
import { accountProblems } from '../../accounts/shell/http/account.errors.js';
import { newId } from '../../shared/shell/ids.js';
import type { Decision } from '../../shared/core/data/Decision.type.js';
import type { AuthorizationEffect } from '../core/data/Effect.type.js';
import type { Role } from '../core/data/Role.type.js';
import {
  assignRole,
  unassignRole,
} from '../core/processes/accountRole.process.js';
import {
  createRole,
  deleteRole,
  updateRole,
} from '../core/processes/role.process.js';
import {
  grantPermission,
  revokePermission,
} from '../core/processes/rolePermission.process.js';
import { permissions, roles } from './db/authorization.tables.js';
import { runAuthorizationEffect } from './effect.js';
import { authorizationProblems } from './http/authorization.errors.js';
import {
  type CreateRoleDto,
  type PermissionDto,
  type RoleDto,
  toPermissionDto,
  toRoleDto,
  type UpdateRoleDto,
} from './http/authorization.dto.js';
import { adminGrants, lockRoles, permissionsOfRoles } from './queries.js';

/** Name of the unique constraint on `roles.name` (see the migrations). */
const ROLE_NAME_UNIQUE = 'roles_name_unique';

const problems = {
  ...authorizationProblems,
  'account-not-found': accountProblems['account-not-found'],
};
type Refusal = keyof typeof problems;

/**
 * Administration of the roles. Every change runs in one transaction, which first takes the
 * roles lock: what the process reads (who still holds `roles:manage`) can't change before
 * its effects are written.
 */
@Injectable()
export class AuthorizationService {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    @Inject(Clock) private readonly clock: Clock,
  ) {}

  async listPermissions(): Promise<PermissionDto[]> {
    const rows = await this.db
      .select()
      .from(permissions)
      .orderBy(asc(permissions.name));
    return rows.map(toPermissionDto);
  }

  async listRoles(): Promise<RoleDto[]> {
    const rows = await this.db.select().from(roles).orderBy(asc(roles.name));
    const granted = await permissionsOfRoles(
      this.db,
      rows.map(({ id }) => id),
    );
    return rows.map((role) => toRoleDto(role, granted.get(role.id) ?? []));
  }

  async getRole(id: string): Promise<RoleDto> {
    const role = await findRole(this.db, id);
    if (!role) throw problems['role-not-found']();
    return this.roleDto(this.db, role);
  }

  async createRole(input: CreateRoleDto): Promise<RoleDto> {
    const { role } = await this.change(async (tx) =>
      createRole(
        input,
        { nameTaken: await nameTaken(tx, input.name) },
        newId(),
        this.clock.now(),
      ),
    );
    return this.roleDto(this.db, role);
  }

  async updateRole(id: string, changes: UpdateRoleDto): Promise<RoleDto> {
    const { role } = await this.change(async (tx) =>
      updateRole(
        await findRole(tx, id),
        changes,
        {
          nameTaken:
            changes.name !== undefined &&
            (await nameTaken(tx, changes.name, id)),
        },
        this.clock.now(),
      ),
    );
    return this.roleDto(this.db, role);
  }

  async deleteRole(id: string): Promise<void> {
    await this.change(async (tx) =>
      deleteRole(await findRole(tx, id), await adminGrants(tx)),
    );
  }

  async grantPermission(roleId: string, permission: string): Promise<void> {
    await this.change(async (tx) =>
      grantPermission(
        await findRole(tx, roleId),
        await findPermission(tx, permission),
      ),
    );
  }

  async revokePermission(roleId: string, permission: string): Promise<void> {
    await this.change(async (tx) =>
      revokePermission(
        await findRole(tx, roleId),
        await findPermission(tx, permission),
        await adminGrants(tx),
      ),
    );
  }

  async assignRole(accountId: string, roleId: string): Promise<void> {
    await this.change(async (tx) =>
      assignRole(
        await findAccount(tx, accountId),
        await findRole(tx, roleId),
        this.clock.now(),
      ),
    );
  }

  async unassignRole(accountId: string, roleId: string): Promise<void> {
    await this.change(async (tx) =>
      unassignRole(
        await findAccount(tx, accountId),
        await findRole(tx, roleId),
        await adminGrants(tx),
      ),
    );
  }

  /**
   * Runs a use case in one locked transaction: `decide` reads and asks the process, then
   * its effects are run. A refusal rolls back and becomes its problem.
   */
  private change<TValue>(
    decide: (
      tx: Database,
    ) => Promise<Decision<AuthorizationEffect, TValue, Refusal>>,
  ): Promise<TValue> {
    return this.db
      .transaction(async (tx) => {
        await lockRoles(tx);
        const decision = await decide(tx);
        if (!decision.ok) throw problems[decision.error]();
        for (const effect of decision.effects) {
          await runAuthorizationEffect(tx, effect);
        }
        return decision.value;
      })
      .catch((error: unknown) => {
        // The process checked the name was free; this covers a concurrent request taking it.
        if (isUniqueViolation(error, ROLE_NAME_UNIQUE)) {
          throw problems['role-name-taken']();
        }
        throw error;
      });
  }

  private async roleDto(db: Database, role: Role): Promise<RoleDto> {
    const granted = await permissionsOfRoles(db, [role.id]);
    return toRoleDto(role, granted.get(role.id) ?? []);
  }
}

async function findRole(db: Database, id: string): Promise<Role | undefined> {
  const [role] = await db.select().from(roles).where(eq(roles.id, id));
  return role;
}

async function findPermission(db: Database, name: string) {
  const [permission] = await db
    .select()
    .from(permissions)
    .where(eq(permissions.name, name));
  return permission;
}

async function findAccount(db: Database, id: string) {
  const [account] = await db
    .select({ id: accounts.id })
    .from(accounts)
    .where(eq(accounts.id, id));
  return account;
}

/** Whether a role other than `exceptId` has this name. */
async function nameTaken(
  db: Database,
  name: string,
  exceptId?: string,
): Promise<boolean> {
  const [taken] = await db
    .select({ id: roles.id })
    .from(roles)
    .where(
      exceptId === undefined
        ? eq(roles.name, name)
        : and(eq(roles.name, name), ne(roles.id, exceptId)),
    );
  return taken !== undefined;
}

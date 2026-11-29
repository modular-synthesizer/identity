import { asc, eq, inArray, sql } from 'drizzle-orm';
import type { Database } from '../../../database/database.module.js';
import { ROLES_MANAGE } from '../core/data/Constants.js';
import type { AdminGrant } from '../core/shared/lastAdmin.js';
import {
  accountRoles,
  permissions,
  rolePermissions,
  roles,
} from './db/authorization.tables.js';

/** The permissions an account holds through its roles, sorted, without duplicates. */
export async function permissionsOf(
  db: Database,
  accountId: string,
): Promise<string[]> {
  const rows = await db
    .selectDistinct({ name: permissions.name })
    .from(accountRoles)
    .innerJoin(rolePermissions, eq(rolePermissions.roleId, accountRoles.roleId))
    .innerJoin(permissions, eq(permissions.id, rolePermissions.permissionId))
    .where(eq(accountRoles.accountId, accountId))
    .orderBy(asc(permissions.name));
  return rows.map(({ name }) => name);
}

/** Who holds `roles:manage`, and through which role. */
export function adminGrants(db: Database): Promise<AdminGrant[]> {
  return db
    .select({ accountId: accountRoles.accountId, roleId: accountRoles.roleId })
    .from(accountRoles)
    .innerJoin(rolePermissions, eq(rolePermissions.roleId, accountRoles.roleId))
    .innerJoin(permissions, eq(permissions.id, rolePermissions.permissionId))
    .where(eq(permissions.name, ROLES_MANAGE));
}

/** The roles every new account receives. */
export async function defaultRoleIds(db: Database): Promise<string[]> {
  const rows = await db
    .select({ id: roles.id })
    .from(roles)
    .where(eq(roles.isDefault, true));
  return rows.map(({ id }) => id);
}

/** Any number: it only has to be the same for every transaction that takes the lock. */
const ROLES_LOCK = 72_011_001;

/**
 * Serialises, until the end of the transaction, the operations that may take
 * `roles:manage` away: two concurrent removals each seeing the other administrator
 * could otherwise leave none.
 */
export async function lockRoles(tx: Database): Promise<void> {
  await tx.execute(sql`select pg_advisory_xact_lock(${ROLES_LOCK})`);
}

/** The roles of each account, sorted by name. */
export async function rolesOf(
  db: Database,
  accountIds: readonly string[],
): Promise<Map<string, { id: string; name: string; label: string }[]>> {
  const byAccount = new Map(
    accountIds.map((id) => [
      id,
      [] as { id: string; name: string; label: string }[],
    ]),
  );
  if (accountIds.length === 0) return byAccount;
  const rows = await db
    .select({
      accountId: accountRoles.accountId,
      id: roles.id,
      name: roles.name,
      label: roles.label,
    })
    .from(accountRoles)
    .innerJoin(roles, eq(roles.id, accountRoles.roleId))
    .where(inArray(accountRoles.accountId, [...accountIds]))
    .orderBy(asc(roles.name));
  for (const { accountId, ...role } of rows) {
    byAccount.get(accountId)?.push(role);
  }
  return byAccount;
}

/** The permissions each role grants, sorted by name. */
export async function permissionsOfRoles(
  db: Database,
  roleIds: readonly string[],
): Promise<Map<string, string[]>> {
  const byRole = new Map(roleIds.map((id) => [id, [] as string[]]));
  if (roleIds.length === 0) return byRole;
  const rows = await db
    .select({ roleId: rolePermissions.roleId, name: permissions.name })
    .from(rolePermissions)
    .innerJoin(permissions, eq(permissions.id, rolePermissions.permissionId))
    .where(inArray(rolePermissions.roleId, [...roleIds]))
    .orderBy(asc(permissions.name));
  for (const { roleId, name } of rows) byRole.get(roleId)?.push(name);
  return byRole;
}

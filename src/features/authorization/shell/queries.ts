import { asc, eq, sql } from 'drizzle-orm';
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

import { and, eq } from 'drizzle-orm';
import type { Database } from '../../../database/database.module.js';
import type { AuthorizationEffect } from '../core/data/Effect.type.js';
import {
  accountRoles,
  permissions,
  rolePermissions,
  roles,
} from './db/authorization.tables.js';

/** Runs an authorization effect, within the caller's transaction. Reused by other features. */
export async function runAuthorizationEffect(
  db: Database,
  effect: AuthorizationEffect,
): Promise<void> {
  switch (effect.type) {
    case 'authorization.permission.create':
      await db.insert(permissions).values(effect.permission);
      return;
    case 'authorization.permission.describe':
      await db
        .update(permissions)
        .set({ description: effect.description })
        .where(eq(permissions.id, effect.id));
      return;
    case 'authorization.permission.delete':
      await db.delete(permissions).where(eq(permissions.id, effect.id));
      return;
    case 'authorization.role.create':
      await db.insert(roles).values(effect.role);
      return;
    case 'authorization.role.update':
      await db
        .update(roles)
        .set({ ...effect.changes, updatedAt: effect.updatedAt })
        .where(eq(roles.id, effect.id));
      return;
    case 'authorization.role.delete':
      await db.delete(roles).where(eq(roles.id, effect.id));
      return;
    case 'authorization.role.grant':
      await db
        .insert(rolePermissions)
        .values({ roleId: effect.roleId, permissionId: effect.permissionId })
        .onConflictDoNothing();
      return;
    case 'authorization.role.revoke':
      await db
        .delete(rolePermissions)
        .where(
          and(
            eq(rolePermissions.roleId, effect.roleId),
            eq(rolePermissions.permissionId, effect.permissionId),
          ),
        );
      return;
    case 'authorization.account.assignRole':
      await db
        .insert(accountRoles)
        .values({
          accountId: effect.accountId,
          roleId: effect.roleId,
          assignedAt: effect.assignedAt,
        })
        .onConflictDoNothing();
      return;
    case 'authorization.account.unassignRole':
      await db
        .delete(accountRoles)
        .where(
          and(
            eq(accountRoles.accountId, effect.accountId),
            eq(accountRoles.roleId, effect.roleId),
          ),
        );
      return;
  }
}

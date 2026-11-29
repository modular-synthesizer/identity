import { eq } from 'drizzle-orm';
import {
  accountRoles,
  permissions,
  rolePermissions,
  roles,
} from '../../src/features/authorization/shell/db/authorization.tables.js';
import { PERMISSION_CATALOG } from '../../src/features/authorization/core/data/permissions.catalog.js';
import { newId } from '../../src/features/shared/shell/ids.js';
import { registerAccount } from './register.js';
import type { TestApp } from './test-app.js';

/**
 * Registers an account and gives it, straight in the database, a role granting
 * `permissions`; returns its tokens, issued after the role was given.
 */
export async function registerWithPermissions(
  t: TestApp,
  {
    email,
    username,
    permissions: granted,
    roleName = `role-${username.toLowerCase()}`,
  }: {
    email: string;
    username: string;
    permissions: string[];
    roleName?: string;
  },
): Promise<{
  accessToken: string;
  refreshToken: string;
  accountId: string;
  roleId: string;
}> {
  const { account, refreshToken } = await registerAccount(t, {
    email,
    username,
  });
  const roleId = newId();
  await t.db.insert(roles).values({
    id: roleId,
    name: roleName,
    label: roleName,
    isDefault: false,
    createdAt: t.clock.now(),
    updatedAt: t.clock.now(),
  });
  for (const name of granted) {
    const [permission] = await t.db
      .select()
      .from(permissions)
      .where(eq(permissions.name, name));
    await t.db
      .insert(rolePermissions)
      .values({ roleId, permissionId: permission.id });
  }
  await t.db.insert(accountRoles).values({
    accountId: account.id,
    roleId,
    assignedAt: t.clock.now(),
  });
  const renewal = await t.inject({
    method: 'POST',
    url: '/sessions/current/token',
    headers: { authorization: `Bearer ${refreshToken}` },
  });
  return {
    accessToken: renewal.json().accessToken,
    refreshToken,
    accountId: account.id,
    roleId,
  };
}

/** Every permission of the catalog. */
export const ALL_PERMISSIONS = PERMISSION_CATALOG.map(({ name }) => name);

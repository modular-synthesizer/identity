import { eq } from 'drizzle-orm';
import {
  accountRoles,
  permissions,
  rolePermissions,
  roles,
} from '../src/features/authorization/shell/db/authorization.tables.js';
import { syncPermissionCatalog } from '../src/features/authorization/shell/catalog-sync.js';
import { PERMISSION_CATALOG } from '../src/features/authorization/core/data/permissions.catalog.js';
import { newId } from '../src/features/shared/shell/ids.js';
import { A_PASSWORD, registerAccount } from './helpers/register.js';
import { createTestApp, type TestApp } from './helpers/test-app.js';

const claimsOf = (token: string) =>
  JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString());

describe('authorization: catalog, roles and permissions in the access token', () => {
  let t: TestApp;

  beforeEach(async () => {
    t = await createTestApp();
  });

  afterEach(async () => {
    await t.close();
  });

  async function createRole(
    name: string,
    granted: string[],
    { isDefault = false } = {},
  ): Promise<string> {
    const id = newId();
    await t.db.insert(roles).values({
      id,
      name,
      label: name,
      isDefault,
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
        .values({ roleId: id, permissionId: permission.id });
    }
    return id;
  }

  const renew = async (refreshToken: string) =>
    (
      await t.inject({
        method: 'POST',
        url: '/sessions/current/token',
        headers: { authorization: `Bearer ${refreshToken}` },
      })
    ).json().accessToken as string;

  describe('catalog synchronisation', () => {
    it('stores every permission of the catalog', async () => {
      const stored = await t.db.select().from(permissions);

      expect(stored.map(({ name }) => name).sort()).toEqual(
        PERMISSION_CATALOG.map(({ name }) => name).sort(),
      );
    });

    it('changes nothing when run again', async () => {
      expect(await syncPermissionCatalog(t.db)).toEqual({
        added: [],
        described: [],
        removed: [],
      });
    });

    it('removes a permission gone from the catalog, and from every role', async () => {
      const roleId = await createRole('auditor', [
        'accounts:read',
        'roles:read',
      ]);

      const report = await syncPermissionCatalog(
        t.db,
        PERMISSION_CATALOG.filter(({ name }) => name !== 'accounts:read'),
      );

      expect(report.removed).toEqual(['accounts:read']);
      const granted = await t.db
        .select({ name: permissions.name })
        .from(rolePermissions)
        .innerJoin(
          permissions,
          eq(permissions.id, rolePermissions.permissionId),
        )
        .where(eq(rolePermissions.roleId, roleId));
      expect(granted).toEqual([{ name: 'roles:read' }]);
    });

    it('fails, changing nothing, when the removal would leave no administrator', async () => {
      const { account } = await registerAccount(t, {
        email: 'ada@example.test',
        username: 'Ada',
      });
      const adminId = await createRole('admin', ['roles:manage']);
      await t.db.insert(accountRoles).values({
        accountId: account.id,
        roleId: adminId,
        assignedAt: t.clock.now(),
      });

      await expect(
        syncPermissionCatalog(
          t.db,
          PERMISSION_CATALOG.filter(({ name }) => name !== 'roles:manage'),
        ),
      ).rejects.toThrow(/last-admin/);
      expect(await t.db.select().from(permissions)).toHaveLength(
        PERMISSION_CATALOG.length,
      );
    });
  });

  describe('permissions in the access token', () => {
    it('carries the permissions of every role of the account, sorted, once', async () => {
      const { account, refreshToken } = await registerAccount(t, {
        email: 'ada@example.test',
        username: 'Ada',
      });
      for (const roleId of [
        await createRole('auditor', ['accounts:read', 'roles:read']),
        await createRole('reader', ['roles:read']),
      ]) {
        await t.db.insert(accountRoles).values({
          accountId: account.id,
          roleId,
          assignedAt: t.clock.now(),
        });
      }

      expect(claimsOf(await renew(refreshToken)).permissions).toEqual([
        'accounts:read',
        'roles:read',
      ]);
    });

    it('reflects a role change at the next renewal', async () => {
      const { account, refreshToken } = await registerAccount(t, {
        email: 'ada@example.test',
        username: 'Ada',
      });
      const roleId = await createRole('auditor', ['accounts:read']);
      await t.db.insert(accountRoles).values({
        accountId: account.id,
        roleId,
        assignedAt: t.clock.now(),
      });
      expect(claimsOf(await renew(refreshToken)).permissions).toEqual([
        'accounts:read',
      ]);

      await t.db
        .delete(rolePermissions)
        .where(eq(rolePermissions.roleId, roleId));

      expect(claimsOf(await renew(refreshToken)).permissions).toEqual([]);
    });
  });

  describe('default roles', () => {
    it('are given to the accounts created afterwards, from their first token', async () => {
      const early = await registerAccount(t, {
        email: 'early@example.test',
        username: 'Early',
      });
      await createRole('member', ['roles:read'], { isDefault: true });
      await createRole('staff', ['accounts:read'], { isDefault: true });
      await createRole('other', ['sessions:revoke']);

      const late = await registerAccount(t, {
        email: 'late@example.test',
        username: 'Late',
      });

      expect(claimsOf(late.accessToken).permissions).toEqual([
        'accounts:read',
        'roles:read',
      ]);
      const signIn = await t.inject({
        method: 'POST',
        url: '/sessions',
        payload: { email: 'early@example.test', password: A_PASSWORD },
      });
      expect(claimsOf(signIn.json().accessToken).permissions).toEqual([]);
      expect(claimsOf(early.accessToken).permissions).toEqual([]);
    });
  });
});

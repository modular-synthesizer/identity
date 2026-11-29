import type { InjectOptions } from 'light-my-request';
import { ALL_PERMISSIONS, registerWithPermissions } from './helpers/admin.js';
import { registerAccount } from './helpers/register.js';
import { createTestApp, type TestApp } from './helpers/test-app.js';

const UNKNOWN_ID = '01900000-0000-7000-8000-000000000000';

const claimsOf = (token: string) =>
  JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString());

describe('authorization: administration API', () => {
  let t: TestApp;
  let admin: Awaited<ReturnType<typeof registerWithPermissions>>;

  beforeEach(async () => {
    t = await createTestApp();
    admin = await registerWithPermissions(t, {
      email: 'admin@example.test',
      username: 'Admin',
      permissions: ALL_PERMISSIONS,
      roleName: 'admin',
    });
  });

  afterEach(async () => {
    await t.close();
  });

  const as = (token: string, options: InjectOptions) =>
    t.inject({
      ...options,
      headers: { ...options.headers, authorization: `Bearer ${token}` },
    });

  const asAdmin = (options: InjectOptions) => as(admin.accessToken, options);

  const renew = async (refreshToken: string) =>
    (
      await t.inject({
        method: 'POST',
        url: '/sessions/current/token',
        headers: { authorization: `Bearer ${refreshToken}` },
      })
    ).json().accessToken as string;

  const createRole = async (payload: object) =>
    asAdmin({ method: 'POST', url: '/roles', payload });

  describe('access', () => {
    const routes: [InjectOptions['method'], string, string][] = [
      ['GET', '/permissions', 'roles:read'],
      ['GET', '/roles', 'roles:read'],
      ['GET', `/roles/${UNKNOWN_ID}`, 'roles:read'],
      ['POST', '/roles', 'roles:manage'],
      ['PATCH', `/roles/${UNKNOWN_ID}`, 'roles:manage'],
      ['DELETE', `/roles/${UNKNOWN_ID}`, 'roles:manage'],
      ['PUT', `/roles/${UNKNOWN_ID}/permissions/roles:read`, 'roles:manage'],
      ['DELETE', `/roles/${UNKNOWN_ID}/permissions/roles:read`, 'roles:manage'],
      ['GET', '/accounts', 'accounts:read'],
      ['GET', `/accounts/${UNKNOWN_ID}`, 'accounts:read'],
      ['PUT', `/accounts/${UNKNOWN_ID}/roles/${UNKNOWN_ID}`, 'roles:manage'],
      ['DELETE', `/accounts/${UNKNOWN_ID}/roles/${UNKNOWN_ID}`, 'roles:manage'],
      ['DELETE', `/accounts/${UNKNOWN_ID}/sessions`, 'sessions:revoke'],
    ];

    it('requires an access token on every route', async () => {
      for (const [method, url] of routes) {
        const response = await t.inject({ method, url });
        expect(response.statusCode, `${method} ${url}`).toBe(401);
        expect(response.json().code).toBe('session/unauthenticated');
      }
    });

    it('requires the permission of each route', async () => {
      const others = await registerWithPermissions(t, {
        email: 'grace@example.test',
        username: 'Grace',
        permissions: [],
      });
      for (const [index, [method, url, permission]] of routes.entries()) {
        const allButOne = await registerWithPermissions(t, {
          email: `user${index}@example.test`,
          username: `user${index}`,
          permissions: ALL_PERMISSIONS.filter((p) => p !== permission),
        });
        for (const token of [others.accessToken, allButOne.accessToken]) {
          const response = await as(token, { method, url, payload: {} });
          expect(response.statusCode, `${method} ${url}`).toBe(403);
          expect(response.json()).toMatchObject({
            code: 'authorization/forbidden',
          });
        }
      }
    });

    it('still serves /accounts/me to an account without permissions', async () => {
      const { accessToken } = await registerAccount(t, {
        email: 'plain@example.test',
        username: 'Plain',
      });

      const response = await as(accessToken, {
        method: 'GET',
        url: '/accounts/me',
      });

      expect(response.statusCode).toBe(200);
      expect(response.json()).toMatchObject({ roles: [], permissions: [] });
    });
  });

  describe('GET /permissions', () => {
    it('lists the catalog, sorted by name', async () => {
      const response = await asAdmin({ method: 'GET', url: '/permissions' });

      expect(response.statusCode).toBe(200);
      expect(response.json().map(({ name }: { name: string }) => name)).toEqual(
        [...ALL_PERMISSIONS].sort(),
      );
      expect(response.json()[0]).toEqual({
        id: expect.any(String),
        name: 'accounts:read',
        description: expect.any(String),
      });
    });
  });

  describe('roles', () => {
    it('creates, reads, changes and deletes a role', async () => {
      const created = await createRole({ name: 'auditor', label: 'Auditor' });
      expect(created.statusCode).toBe(201);
      const role = created.json();
      expect(role).toEqual({
        id: expect.any(String),
        name: 'auditor',
        label: 'Auditor',
        description: null,
        isDefault: false,
        permissions: [],
      });

      const changed = await asAdmin({
        method: 'PATCH',
        url: `/roles/${role.id}`,
        payload: { description: 'Reads everything', isDefault: true },
      });
      expect(changed.json()).toMatchObject({
        name: 'auditor',
        description: 'Reads everything',
        isDefault: true,
      });
      expect(
        (await asAdmin({ method: 'GET', url: `/roles/${role.id}` })).json(),
      ).toEqual(changed.json());
      expect(
        (await asAdmin({ method: 'GET', url: '/roles' }))
          .json()
          .map(({ name }: { name: string }) => name),
      ).toEqual(['admin', 'auditor']);

      expect(
        (await asAdmin({ method: 'DELETE', url: `/roles/${role.id}` }))
          .statusCode,
      ).toBe(204);
      const gone = await asAdmin({ method: 'GET', url: `/roles/${role.id}` });
      expect(gone.statusCode).toBe(404);
      expect(gone.json().code).toBe('role/not-found');
    });

    it('refuses a malformed or taken name', async () => {
      const malformed = await createRole({ name: 'Auditor', label: 'x' });
      expect(malformed.statusCode).toBe(400);
      expect(malformed.json().code).toBe('role/invalid-name');

      const taken = await createRole({ name: 'admin', label: 'x' });
      expect(taken.statusCode).toBe(409);
      expect(taken.json().code).toBe('role/name-taken');

      const { id } = (await createRole({ name: 'auditor', label: 'x' })).json();
      const renamed = await asAdmin({
        method: 'PATCH',
        url: `/roles/${id}`,
        payload: { name: 'admin' },
      });
      expect(renamed.statusCode).toBe(409);
      const kept = await asAdmin({
        method: 'PATCH',
        url: `/roles/${id}`,
        payload: { name: 'auditor', label: 'Same name' },
      });
      expect(kept.statusCode).toBe(200);
    });

    it('refuses unknown fields and a malformed id', async () => {
      expect(
        (await createRole({ name: 'auditor', label: 'x', extra: 1 })).json()
          .code,
      ).toBe('request/invalid');
      expect(
        (await asAdmin({ method: 'GET', url: '/roles/not-a-uuid' })).statusCode,
      ).toBe(400);
    });
  });

  describe('permissions of a role', () => {
    it('reach the role’s accounts at their next renewal, both ways', async () => {
      const { id: roleId } = (
        await createRole({ name: 'auditor', label: 'Auditor' })
      ).json();
      const grace = await registerAccount(t, {
        email: 'grace@example.test',
        username: 'Grace',
      });
      await asAdmin({
        method: 'PUT',
        url: `/accounts/${grace.account.id}/roles/${roleId}`,
      });

      for (let i = 0; i < 2; i++) {
        const granted = await asAdmin({
          method: 'PUT',
          url: `/roles/${roleId}/permissions/accounts:read`,
        });
        expect(granted.statusCode).toBe(204);
      }
      expect(claimsOf(await renew(grace.refreshToken)).permissions).toEqual([
        'accounts:read',
      ]);
      expect(
        (await asAdmin({ method: 'GET', url: `/roles/${roleId}` })).json()
          .permissions,
      ).toEqual(['accounts:read']);

      for (let i = 0; i < 2; i++) {
        const revoked = await asAdmin({
          method: 'DELETE',
          url: `/roles/${roleId}/permissions/accounts:read`,
        });
        expect(revoked.statusCode).toBe(204);
      }
      expect(claimsOf(await renew(grace.refreshToken)).permissions).toEqual([]);
    });

    it('refuses an unknown role or permission', async () => {
      const { id: roleId } = (
        await createRole({ name: 'auditor', label: 'x' })
      ).json();

      const unknownPermission = await asAdmin({
        method: 'PUT',
        url: `/roles/${roleId}/permissions/trips:read`,
      });
      expect(unknownPermission.statusCode).toBe(404);
      expect(unknownPermission.json().code).toBe('permission/not-found');
      const unknownRole = await asAdmin({
        method: 'PUT',
        url: `/roles/${UNKNOWN_ID}/permissions/roles:read`,
      });
      expect(unknownRole.json().code).toBe('role/not-found');
    });
  });

  describe('roles of an account', () => {
    it('are given and taken, idempotently', async () => {
      const { id: roleId } = (
        await createRole({ name: 'auditor', label: 'Auditor' })
      ).json();
      const grace = await registerAccount(t, {
        email: 'grace@example.test',
        username: 'Grace',
      });
      const url = `/accounts/${grace.account.id}/roles/${roleId}`;

      for (let i = 0; i < 2; i++) {
        expect((await asAdmin({ method: 'PUT', url })).statusCode).toBe(204);
      }
      expect(
        (
          await asAdmin({ method: 'GET', url: `/accounts/${grace.account.id}` })
        ).json().roles,
      ).toEqual([{ id: roleId, name: 'auditor', label: 'Auditor' }]);

      for (let i = 0; i < 2; i++) {
        expect((await asAdmin({ method: 'DELETE', url })).statusCode).toBe(204);
      }
      expect(
        (
          await asAdmin({ method: 'GET', url: `/accounts/${grace.account.id}` })
        ).json().roles,
      ).toEqual([]);
    });

    it('refuses an unknown account or role', async () => {
      const unknownAccount = await asAdmin({
        method: 'PUT',
        url: `/accounts/${UNKNOWN_ID}/roles/${admin.roleId}`,
      });
      expect(unknownAccount.statusCode).toBe(404);
      expect(unknownAccount.json().code).toBe('account/not-found');
      const unknownRole = await asAdmin({
        method: 'PUT',
        url: `/accounts/${admin.accountId}/roles/${UNKNOWN_ID}`,
      });
      expect(unknownRole.json().code).toBe('role/not-found');
    });
  });

  describe('the last administrator', () => {
    const expectLastAdmin = async (method: 'DELETE', url: string) => {
      const response = await asAdmin({ method, url });
      expect(response.statusCode, `${method} ${url}`).toBe(409);
      expect(response.json().code).toBe('role/last-admin');
    };

    it('can’t lose roles:manage, by any route', async () => {
      await expectLastAdmin(
        'DELETE',
        `/accounts/${admin.accountId}/roles/${admin.roleId}`,
      );
      await expectLastAdmin(
        'DELETE',
        `/roles/${admin.roleId}/permissions/roles:manage`,
      );
      await expectLastAdmin('DELETE', `/roles/${admin.roleId}`);

      expect(claimsOf(await renew(admin.refreshToken)).permissions).toContain(
        'roles:manage',
      );
    });

    it('can step down once another account holds roles:manage', async () => {
      const grace = await registerAccount(t, {
        email: 'grace@example.test',
        username: 'Grace',
      });
      await asAdmin({
        method: 'PUT',
        url: `/accounts/${grace.account.id}/roles/${admin.roleId}`,
      });

      const response = await asAdmin({
        method: 'DELETE',
        url: `/accounts/${admin.accountId}/roles/${admin.roleId}`,
      });

      expect(response.statusCode).toBe(204);
      expect(
        claimsOf(await renew(admin.refreshToken)).permissions,
      ).not.toContain('roles:manage');
    });
  });

  describe('accounts', () => {
    beforeEach(async () => {
      for (const [email, username] of [
        ['grace@example.test', 'Grace'],
        ['gr_ace@example.test', 'Gr_Ace'],
        ['ada@example.test', 'Ada'],
      ]) {
        await registerAccount(t, { email, username });
        t.clock.advance(1000);
      }
    });

    const list = async (query = '') =>
      (await asAdmin({ method: 'GET', url: `/accounts${query}` })).json();

    it('lists the accounts oldest first, with their roles', async () => {
      const page = await list();

      expect(
        page.items.map(({ username }: { username: string }) => username),
      ).toEqual(['Admin', 'Grace', 'Gr_Ace', 'Ada']);
      expect(page.items[0]).toEqual({
        id: admin.accountId,
        email: 'admin@example.test',
        username: 'Admin',
        createdAt: expect.any(String),
        roles: [{ id: admin.roleId, name: 'admin', label: 'admin' }],
      });
      expect(page.nextCursor).toBeNull();
    });

    it('pages with a cursor', async () => {
      const first = await list('?limit=3');
      const second = await list(`?limit=3&cursor=${first.nextCursor}`);

      expect(first.items).toHaveLength(3);
      expect(first.nextCursor).toBe(first.items[2].id);
      expect(
        second.items.map(({ username }: { username: string }) => username),
      ).toEqual(['Ada']);
      expect(second.nextCursor).toBeNull();
    });

    it('searches by the start of the email or the username, case ignored', async () => {
      const names = async (q: string) =>
        (await list(`?q=${encodeURIComponent(q)}`)).items.map(
          ({ username }: { username: string }) => username,
        );

      expect(await names('GR')).toEqual(['Grace', 'Gr_Ace']);
      expect(await names('gr_')).toEqual(['Gr_Ace']);
      expect(await names('ada@')).toEqual(['Ada']);
      expect(await names('%')).toEqual([]);
      expect(await names('race')).toEqual([]);
    });

    it('refuses a malformed query', async () => {
      for (const query of ['?limit=0', '?limit=101', '?cursor=x', '?other=1']) {
        const response = await asAdmin({
          method: 'GET',
          url: `/accounts${query}`,
        });
        expect(response.statusCode, query).toBe(400);
      }
    });

    it('returns an account with its roles and permissions', async () => {
      const response = await asAdmin({
        method: 'GET',
        url: `/accounts/${admin.accountId}`,
      });

      expect(response.json()).toMatchObject({
        id: admin.accountId,
        roles: [{ name: 'admin' }],
        permissions: [...ALL_PERMISSIONS].sort(),
      });
      const unknown = await asAdmin({
        method: 'GET',
        url: `/accounts/${UNKNOWN_ID}`,
      });
      expect(unknown.statusCode).toBe(404);
      expect(unknown.json().code).toBe('account/not-found');
    });
  });

  describe('DELETE /accounts/:id/sessions', () => {
    it('signs the account out of every device', async () => {
      const grace = await registerAccount(t, {
        email: 'grace@example.test',
        username: 'Grace',
      });
      const phone = await t.inject({
        method: 'POST',
        url: '/sessions',
        payload: {
          email: 'grace@example.test',
          password: 'correct horse battery staple',
        },
      });

      const response = await asAdmin({
        method: 'DELETE',
        url: `/accounts/${grace.account.id}/sessions`,
      });

      expect(response.statusCode).toBe(204);
      for (const refreshToken of [
        grace.refreshToken,
        phone.json().refreshToken,
      ]) {
        const renewal = await t.inject({
          method: 'POST',
          url: '/sessions/current/token',
          headers: { authorization: `Bearer ${refreshToken}` },
        });
        expect(renewal.statusCode).toBe(401);
      }
      expect(
        (await renew(admin.refreshToken)).length,
        'other accounts stay signed in',
      ).toBeGreaterThan(0);
    });

    it('refuses an unknown account', async () => {
      const response = await asAdmin({
        method: 'DELETE',
        url: `/accounts/${UNKNOWN_ID}/sessions`,
      });

      expect(response.statusCode).toBe(404);
      expect(response.json().code).toBe('account/not-found');
    });
  });

  it('gives a role marked default through the API to the next accounts only', async () => {
    const before = await registerAccount(t, {
      email: 'before@example.test',
      username: 'Before',
    });
    const { id } = (
      await createRole({ name: 'member', label: 'Member', isDefault: true })
    ).json();
    await asAdmin({
      method: 'PUT',
      url: `/roles/${id}/permissions/roles:read`,
    });

    const after = await registerAccount(t, {
      email: 'after@example.test',
      username: 'After',
    });

    expect(claimsOf(after.accessToken).permissions).toEqual(['roles:read']);
    expect(claimsOf(await renew(before.refreshToken)).permissions).toEqual([]);
  });
});

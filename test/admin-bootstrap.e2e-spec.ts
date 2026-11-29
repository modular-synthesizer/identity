import { bootstrapAdmin } from '../src/features/authorization/shell/bootstrap-admin.js';
import { PERMISSION_CATALOG } from '../src/features/authorization/core/data/permissions.catalog.js';
import { registerAccount } from './helpers/register.js';
import { createTestApp, type TestApp } from './helpers/test-app.js';

const claimsOf = (token: string) =>
  JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString());

describe('first administrator', () => {
  let t: TestApp;

  beforeEach(async () => {
    t = await createTestApp();
  });

  afterEach(async () => {
    await t.close();
  });

  const renew = async (refreshToken: string) =>
    (
      await t.inject({
        method: 'POST',
        url: '/sessions/current/token',
        headers: { authorization: `Bearer ${refreshToken}` },
      })
    ).json().accessToken as string;

  it('promotes an existing account, which can then administer the roles', async () => {
    const ada = await registerAccount(t, {
      email: 'ada@example.test',
      username: 'Ada',
    });

    expect(
      await bootstrapAdmin(t.db, '  ADA@example.test', t.clock.now()),
    ).toBe('promoted');

    const accessToken = await renew(ada.refreshToken);
    expect(claimsOf(accessToken).permissions).toEqual(
      PERMISSION_CATALOG.map(({ name }) => name).sort(),
    );
    const roles = await t.inject({
      method: 'GET',
      url: '/roles',
      headers: { authorization: `Bearer ${accessToken}` },
    });
    expect(roles.json()).toEqual([
      expect.objectContaining({ name: 'admin', isDefault: false }),
    ]);
  });

  it('does nothing once an administrator exists', async () => {
    await registerAccount(t, { email: 'ada@example.test', username: 'Ada' });
    const grace = await registerAccount(t, {
      email: 'grace@example.test',
      username: 'Grace',
    });
    await bootstrapAdmin(t.db, 'ada@example.test', t.clock.now());

    expect(
      await bootstrapAdmin(t.db, 'grace@example.test', t.clock.now()),
    ).toBe('admin-exists');
    expect(await bootstrapAdmin(t.db, 'ada@example.test', t.clock.now())).toBe(
      'admin-exists',
    );
    expect(claimsOf(await renew(grace.refreshToken)).permissions).toEqual([]);
  });

  it('fails for an unknown email', async () => {
    await expect(
      bootstrapAdmin(t.db, 'nobody@example.test', t.clock.now()),
    ).rejects.toThrow(/no account/);
  });
});

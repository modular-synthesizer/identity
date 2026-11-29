import { bootstrapAdmin } from '../bootstrapAdmin.process.js';
import { aPermission, aRole, NOW } from './fixtures.js';

describe('bootstrapAdmin', () => {
  const ada = { id: 'ada' };
  const catalog = [aPermission('roles:manage'), aPermission('roles:read')];

  it('creates the admin role with every permission and gives it to the account', () => {
    const decision = bootstrapAdmin(
      ada,
      [],
      undefined,
      catalog,
      'role-admin',
      NOW,
    );

    expect(decision).toEqual({
      ok: true,
      value: { status: 'promoted' },
      effects: [
        {
          type: 'authorization.role.create',
          role: {
            id: 'role-admin',
            name: 'admin',
            label: 'Administrator',
            description: expect.any(String),
            isDefault: false,
            createdAt: NOW,
            updatedAt: NOW,
          },
        },
        {
          type: 'authorization.role.grant',
          roleId: 'role-admin',
          permissionId: 'perm-roles:manage',
        },
        {
          type: 'authorization.role.grant',
          roleId: 'role-admin',
          permissionId: 'perm-roles:read',
        },
        {
          type: 'authorization.account.assignRole',
          accountId: 'ada',
          roleId: 'role-admin',
          assignedAt: NOW,
        },
      ],
    });
  });

  it('reuses an existing admin role, completing its permissions', () => {
    const existing = aRole({ id: 'existing', name: 'admin' });

    const decision = bootstrapAdmin(ada, [], existing, catalog, 'unused', NOW);

    expect(decision.effects.map(({ type }) => type)).toEqual([
      'authorization.role.grant',
      'authorization.role.grant',
      'authorization.account.assignRole',
    ]);
    expect(decision.effects).toContainEqual(
      expect.objectContaining({ roleId: 'existing' }),
    );
  });

  it('does nothing once an account holds roles:manage', () => {
    expect(
      bootstrapAdmin(
        undefined,
        [{ accountId: 'grace', roleId: 'r' }],
        undefined,
        catalog,
        'role-admin',
        NOW,
      ),
    ).toEqual({ ok: true, value: { status: 'admin-exists' }, effects: [] });
  });

  it('refuses an unknown account', () => {
    expect(
      bootstrapAdmin(undefined, [], undefined, catalog, 'role-admin', NOW),
    ).toEqual({ ok: false, error: 'account-not-found', effects: [] });
  });
});

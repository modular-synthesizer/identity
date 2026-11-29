import {
  grantPermission,
  revokePermission,
} from '../rolePermission.process.js';
import { aPermission, aRole } from './fixtures.js';

describe('grantPermission', () => {
  it('adds the permission to the role', () => {
    expect(grantPermission(aRole(), aPermission('roles:read'))).toEqual({
      ok: true,
      value: undefined,
      effects: [
        {
          type: 'authorization.role.grant',
          roleId: 'role-1',
          permissionId: 'perm-roles:read',
        },
      ],
    });
  });

  it('refuses an unknown role or permission', () => {
    expect(grantPermission(undefined, aPermission('roles:read'))).toMatchObject(
      { error: 'role-not-found' },
    );
    expect(grantPermission(aRole(), undefined)).toMatchObject({
      error: 'permission-not-found',
    });
  });
});

describe('revokePermission', () => {
  const admins = [{ accountId: 'ada', roleId: 'role-1' }];

  it('takes the permission from the role', () => {
    expect(
      revokePermission(aRole(), aPermission('roles:read'), admins).effects,
    ).toEqual([
      {
        type: 'authorization.role.revoke',
        roleId: 'role-1',
        permissionId: 'perm-roles:read',
      },
    ]);
  });

  it('refuses to take roles:manage from the administrators’ only role', () => {
    expect(
      revokePermission(aRole(), aPermission('roles:manage'), admins),
    ).toMatchObject({ ok: false, error: 'last-admin' });
  });

  it('takes roles:manage when another role keeps an administrator', () => {
    expect(
      revokePermission(aRole(), aPermission('roles:manage'), [
        ...admins,
        { accountId: 'grace', roleId: 'role-2' },
      ]).ok,
    ).toBe(true);
  });
});

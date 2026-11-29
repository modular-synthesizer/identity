import { assignRole, unassignRole } from '../accountRole.process.js';
import { aRole, NOW } from './fixtures.js';

const ada = { id: 'ada' };

describe('assignRole', () => {
  it('gives the role to the account', () => {
    expect(assignRole(ada, aRole(), NOW)).toEqual({
      ok: true,
      value: undefined,
      effects: [
        {
          type: 'authorization.account.assignRole',
          accountId: 'ada',
          roleId: 'role-1',
          assignedAt: NOW,
        },
      ],
    });
  });

  it('refuses an unknown account or role', () => {
    expect(assignRole(undefined, aRole(), NOW)).toMatchObject({
      error: 'account-not-found',
    });
    expect(assignRole(ada, undefined, NOW)).toMatchObject({
      error: 'role-not-found',
    });
  });
});

describe('unassignRole', () => {
  it('takes the role from the account', () => {
    expect(unassignRole(ada, aRole(), []).effects).toEqual([
      {
        type: 'authorization.account.unassignRole',
        accountId: 'ada',
        roleId: 'role-1',
      },
    ]);
  });

  it('refuses to take the role of the last administrator', () => {
    expect(
      unassignRole(ada, aRole(), [{ accountId: 'ada', roleId: 'role-1' }]),
    ).toMatchObject({ ok: false, error: 'last-admin' });
  });
});

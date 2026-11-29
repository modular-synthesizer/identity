import { leavesNoAdmin } from '../lastAdmin.js';

describe('leavesNoAdmin', () => {
  const ada = { accountId: 'ada', roleId: 'admin' };
  const grace = { accountId: 'grace', roleId: 'admin' };
  const adaAsOwner = { accountId: 'ada', roleId: 'owner' };

  it('lets a role go from an account while another administrator remains', () => {
    expect(
      leavesNoAdmin([ada, grace], {
        kind: 'account-role',
        accountId: 'ada',
        roleId: 'admin',
      }),
    ).toBe(false);
  });

  it('refuses to take the last administrator role away', () => {
    expect(
      leavesNoAdmin([ada], {
        kind: 'account-role',
        accountId: 'ada',
        roleId: 'admin',
      }),
    ).toBe(true);
  });

  it('counts an account holding roles:manage through another role', () => {
    expect(
      leavesNoAdmin([ada, adaAsOwner], {
        kind: 'account-role',
        accountId: 'ada',
        roleId: 'admin',
      }),
    ).toBe(false);
  });

  it('refuses to strip or delete the only role granting roles:manage', () => {
    expect(leavesNoAdmin([ada, grace], { kind: 'role', roleId: 'admin' })).toBe(
      true,
    );
    expect(
      leavesNoAdmin([ada, adaAsOwner], { kind: 'role', roleId: 'admin' }),
    ).toBe(false);
  });

  it('refuses to remove roles:manage itself while someone holds it', () => {
    expect(leavesNoAdmin([ada], { kind: 'permission' })).toBe(true);
  });

  it('lets anything happen while there is no administrator yet', () => {
    expect(leavesNoAdmin([], { kind: 'permission' })).toBe(false);
  });
});

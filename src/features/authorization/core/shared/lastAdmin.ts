/** That an account holds `roles:manage` through a role. */
export type AdminGrant = { accountId: string; roleId: string };

/** What an operation takes away from the administrators. */
export type AdminRemoval =
  /** A role taken from an account. */
  | { kind: 'account-role'; accountId: string; roleId: string }
  /** A role that loses `roles:manage`, or is deleted. */
  | { kind: 'role'; roleId: string }
  /** `roles:manage` itself removed from the catalog. */
  | { kind: 'permission' };

export type LeavesNoAdminFct = (
  grants: readonly AdminGrant[],
  removal: AdminRemoval,
) => boolean;

/**
 * Whether the operation would leave no account holding `roles:manage`, when at least one
 * did. A system without any administrator yet (before the first-administrator script) is
 * left alone: there is nobody to lock out.
 */
export const leavesNoAdmin: LeavesNoAdminFct = (grants, removal) => {
  if (grants.length === 0) return false;
  const remaining = grants.filter((grant) => {
    switch (removal.kind) {
      case 'account-role':
        return !(
          grant.accountId === removal.accountId &&
          grant.roleId === removal.roleId
        );
      case 'role':
        return grant.roleId !== removal.roleId;
      case 'permission':
        return false;
    }
  });
  return remaining.length === 0;
};

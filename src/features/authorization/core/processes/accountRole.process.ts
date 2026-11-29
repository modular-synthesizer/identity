import type { Decision } from '../../../shared/core/data/Decision.type.js';
import { accept, refuse } from '../../../shared/core/data/Decision.type.js';
import type { AuthorizationEffect } from '../data/Effect.type.js';
import type { Role } from '../data/Role.type.js';
import { type AdminGrant, leavesNoAdmin } from '../shared/lastAdmin.js';

type NotFound = 'account-not-found' | 'role-not-found';

export type AssignRoleFct = (
  account: { id: string } | undefined,
  role: Role | undefined,
  now: Date,
) => Decision<AuthorizationEffect, void, NotFound>;

/** Gives a role to an account; giving it twice changes nothing. */
export const assignRole: AssignRoleFct = (account, role, now) => {
  if (!account) return refuse('account-not-found');
  if (!role) return refuse('role-not-found');
  return accept(undefined, [
    {
      type: 'authorization.account.assignRole',
      accountId: account.id,
      roleId: role.id,
      assignedAt: now,
    },
  ]);
};

export type UnassignRoleFct = (
  account: { id: string } | undefined,
  role: Role | undefined,
  adminGrants: readonly AdminGrant[],
) => Decision<AuthorizationEffect, void, NotFound | 'last-admin'>;

/** Takes a role from an account, unless it is the last administrator's. */
export const unassignRole: UnassignRoleFct = (account, role, adminGrants) => {
  if (!account) return refuse('account-not-found');
  if (!role) return refuse('role-not-found');
  if (
    leavesNoAdmin(adminGrants, {
      kind: 'account-role',
      accountId: account.id,
      roleId: role.id,
    })
  ) {
    return refuse('last-admin');
  }
  return accept(undefined, [
    {
      type: 'authorization.account.unassignRole',
      accountId: account.id,
      roleId: role.id,
    },
  ]);
};

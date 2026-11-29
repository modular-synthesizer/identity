import type { Decision } from '../../../shared/core/data/Decision.type.js';
import { accept, refuse } from '../../../shared/core/data/Decision.type.js';
import { ROLES_MANAGE } from '../data/Constants.js';
import type { AuthorizationEffect } from '../data/Effect.type.js';
import type { Permission } from '../data/Permission.type.js';
import type { Role } from '../data/Role.type.js';
import { type AdminGrant, leavesNoAdmin } from '../shared/lastAdmin.js';

type NotFound = 'role-not-found' | 'permission-not-found';

export type GrantPermissionFct = (
  role: Role | undefined,
  permission: Permission | undefined,
) => Decision<AuthorizationEffect, void, NotFound>;

/** Adds a permission to a role; granting it twice changes nothing. */
export const grantPermission: GrantPermissionFct = (role, permission) => {
  if (!role) return refuse('role-not-found');
  if (!permission) return refuse('permission-not-found');
  return accept(undefined, [
    {
      type: 'authorization.role.grant',
      roleId: role.id,
      permissionId: permission.id,
    },
  ]);
};

export type RevokePermissionFct = (
  role: Role | undefined,
  permission: Permission | undefined,
  adminGrants: readonly AdminGrant[],
) => Decision<AuthorizationEffect, void, NotFound | 'last-admin'>;

/**
 * Takes a permission from a role; taking one it doesn't grant changes nothing. Refused for
 * `roles:manage` when no other role would leave an administrator.
 */
export const revokePermission: RevokePermissionFct = (
  role,
  permission,
  adminGrants,
) => {
  if (!role) return refuse('role-not-found');
  if (!permission) return refuse('permission-not-found');
  if (
    permission.name === ROLES_MANAGE &&
    leavesNoAdmin(adminGrants, { kind: 'role', roleId: role.id })
  ) {
    return refuse('last-admin');
  }
  return accept(undefined, [
    {
      type: 'authorization.role.revoke',
      roleId: role.id,
      permissionId: permission.id,
    },
  ]);
};

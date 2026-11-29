import type { Decision } from '../../../shared/core/data/Decision.type.js';
import { accept, refuse } from '../../../shared/core/data/Decision.type.js';
import { ADMIN_ROLE_NAME } from '../data/Constants.js';
import type { AuthorizationEffect } from '../data/Effect.type.js';
import type { Permission } from '../data/Permission.type.js';
import type { Role } from '../data/Role.type.js';
import type { AdminGrant } from '../shared/lastAdmin.js';

export type BootstrapAdminFct = (
  /** The account of the email given, if any. */
  account: { id: string } | undefined,
  /** Who holds `roles:manage` now. */
  adminGrants: readonly AdminGrant[],
  /** The role named `admin`, if it exists. */
  adminRole: Role | undefined,
  /** Every stored permission (the catalog, synchronised). */
  permissions: readonly Permission[],
  /** Id for the `admin` role, used if it has to be created. */
  roleId: string,
  now: Date,
) => Decision<
  AuthorizationEffect,
  { status: 'promoted' | 'admin-exists' },
  'account-not-found'
>;

/**
 * Designates the first administrator: gives the account the `admin` role, which grants
 * every permission (created if missing, completed if it lacks some). Does nothing once an
 * account holds `roles:manage`: from then on, administrators manage the roles by the API.
 */
export const bootstrapAdmin: BootstrapAdminFct = (
  account,
  adminGrants,
  adminRole,
  permissions,
  roleId,
  now,
) => {
  if (adminGrants.length > 0) return accept({ status: 'admin-exists' }, []);
  if (!account) return refuse('account-not-found');

  const role: Role = adminRole ?? {
    id: roleId,
    name: ADMIN_ROLE_NAME,
    label: 'Administrator',
    description: 'Every permission. Given by the first-administrator script.',
    isDefault: false,
    createdAt: now,
    updatedAt: now,
  };
  return accept({ status: 'promoted' }, [
    ...(adminRole
      ? []
      : [{ type: 'authorization.role.create' as const, role }]),
    ...permissions.map((permission): AuthorizationEffect => ({
      type: 'authorization.role.grant',
      roleId: role.id,
      permissionId: permission.id,
    })),
    {
      type: 'authorization.account.assignRole',
      accountId: account.id,
      roleId: role.id,
      assignedAt: now,
    },
  ]);
};

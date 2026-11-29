import type { Decision } from '../../../shared/core/data/Decision.type.js';
import { accept, refuse } from '../../../shared/core/data/Decision.type.js';
import { ROLE_NAME } from '../data/Constants.js';
import type { AuthorizationEffect } from '../data/Effect.type.js';
import type { Role } from '../data/Role.type.js';
import { type AdminGrant, leavesNoAdmin } from '../shared/lastAdmin.js';

export type RoleInput = Pick<Role, 'name' | 'label'> &
  Partial<Pick<Role, 'description' | 'isDefault'>>;

export type RoleChanges = Partial<
  Pick<Role, 'name' | 'label' | 'description' | 'isDefault'>
>;

/** Whether another role already has the name asked for. */
export type NameConflict = { nameTaken: boolean };

export type CreateRoleFct = (
  input: RoleInput,
  conflict: NameConflict,
  id: string,
  now: Date,
) => Decision<
  AuthorizationEffect,
  { role: Role },
  'invalid-role-name' | 'role-name-taken'
>;

/** Creates a role, with no permission yet. */
export const createRole: CreateRoleFct = (input, conflict, id, now) => {
  if (!ROLE_NAME.test(input.name)) return refuse('invalid-role-name');
  if (conflict.nameTaken) return refuse('role-name-taken');

  const role: Role = {
    id,
    name: input.name,
    label: input.label,
    description: input.description ?? null,
    isDefault: input.isDefault ?? false,
    createdAt: now,
    updatedAt: now,
  };
  return accept({ role }, [{ type: 'authorization.role.create', role }]);
};

export type UpdateRoleFct = (
  role: Role | undefined,
  changes: RoleChanges,
  conflict: NameConflict,
  now: Date,
) => Decision<
  AuthorizationEffect,
  { role: Role },
  'role-not-found' | 'invalid-role-name' | 'role-name-taken'
>;

/**
 * Changes the fields given. Marking a role as default, or no longer, changes nothing for
 * the accounts that exist: only the next ones receive it.
 */
export const updateRole: UpdateRoleFct = (role, changes, conflict, now) => {
  if (!role) return refuse('role-not-found');
  if (changes.name !== undefined && !ROLE_NAME.test(changes.name)) {
    return refuse('invalid-role-name');
  }
  if (conflict.nameTaken) return refuse('role-name-taken');

  return accept({ role: { ...role, ...changes, updatedAt: now } }, [
    { type: 'authorization.role.update', id: role.id, changes, updatedAt: now },
  ]);
};

export type DeleteRoleFct = (
  role: Role | undefined,
  adminGrants: readonly AdminGrant[],
) => Decision<AuthorizationEffect, void, 'role-not-found' | 'last-admin'>;

/** Deletes a role, which takes it from every account, unless no administrator would remain. */
export const deleteRole: DeleteRoleFct = (role, adminGrants) => {
  if (!role) return refuse('role-not-found');
  if (leavesNoAdmin(adminGrants, { kind: 'role', roleId: role.id })) {
    return refuse('last-admin');
  }
  return accept(undefined, [
    { type: 'authorization.role.delete', id: role.id },
  ]);
};

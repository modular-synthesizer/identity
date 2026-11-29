import { z } from 'zod';
import type { Permission } from '../../core/data/Permission.type.js';
import type { Role } from '../../core/data/Role.type.js';

export const permissionDto = z
  .object({
    id: z.uuid(),
    name: z.string().describe('`<resource>:<action>`, e.g. `trips:read`.'),
    description: z.string(),
  })
  .meta({ id: 'Permission' });

export const roleDto = z
  .object({
    id: z.uuid(),
    name: z.string(),
    label: z.string(),
    description: z.string().nullable(),
    isDefault: z
      .boolean()
      .describe('Given to every account created afterwards.'),
    permissions: z.array(z.string()).describe('Names, sorted.'),
  })
  .meta({ id: 'Role' });

/** A role as listed on an account. */
export const roleRefDto = z
  .object({ id: z.uuid(), name: z.string(), label: z.string() })
  .meta({ id: 'RoleRef' });

const roleFields = {
  name: z
    .string()
    .max(64)
    .describe(
      'Unique: 2 to 32 lower-case letters, digits or `-`, starting with a letter.',
    ),
  label: z.string().trim().min(1).max(100),
  description: z.string().trim().max(500).nullable(),
  isDefault: z.boolean(),
};

export const createRoleDto = z.strictObject({
  name: roleFields.name,
  label: roleFields.label,
  description: roleFields.description.optional(),
  isDefault: roleFields.isDefault.optional(),
});

/** Fields left out are kept; `description: null` clears it. */
export const updateRoleDto = z.strictObject(
  z.object(roleFields).partial().shape,
);

export const idParam = z.uuid();

export type PermissionDto = z.infer<typeof permissionDto>;
export type RoleDto = z.infer<typeof roleDto>;
export type RoleRefDto = z.infer<typeof roleRefDto>;
export type CreateRoleDto = z.infer<typeof createRoleDto>;
export type UpdateRoleDto = z.infer<typeof updateRoleDto>;

export const toPermissionDto = ({
  id,
  name,
  description,
}: Permission): PermissionDto => ({ id, name, description });

export const toRoleDto = (role: Role, permissions: string[]): RoleDto => ({
  id: role.id,
  name: role.name,
  label: role.label,
  description: role.description,
  isDefault: role.isDefault,
  permissions,
});

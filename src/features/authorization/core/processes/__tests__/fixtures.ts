import type { Permission } from '../../data/Permission.type.js';
import type { Role } from '../../data/Role.type.js';

export const NOW = new Date('2026-01-01T12:00:00.000Z');

export const aRole = (overrides: Partial<Role> = {}): Role => ({
  id: 'role-1',
  name: 'auditor',
  label: 'Auditor',
  description: null,
  isDefault: false,
  createdAt: new Date('2025-12-01T00:00:00.000Z'),
  updatedAt: new Date('2025-12-01T00:00:00.000Z'),
  ...overrides,
});

export const aPermission = (name: string, id = `perm-${name}`): Permission => ({
  id,
  name,
  description: '',
});

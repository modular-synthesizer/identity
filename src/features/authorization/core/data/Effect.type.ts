import type { Permission } from './Permission.type.js';
import type { Role } from './Role.type.js';

export type AuthorizationEffect =
  | { type: 'authorization.permission.create'; permission: Permission }
  | {
      type: 'authorization.permission.describe';
      id: string;
      description: string;
    }
  /** Also removes it from every role. */
  | { type: 'authorization.permission.delete'; id: string }
  | { type: 'authorization.role.create'; role: Role }
  | {
      type: 'authorization.role.update';
      id: string;
      changes: Partial<
        Pick<Role, 'name' | 'label' | 'description' | 'isDefault'>
      >;
      updatedAt: Date;
    }
  /** Also takes it from every account. */
  | { type: 'authorization.role.delete'; id: string }
  /** Idempotent. */
  | {
      type: 'authorization.role.grant';
      roleId: string;
      permissionId: string;
    }
  /** Idempotent. */
  | {
      type: 'authorization.role.revoke';
      roleId: string;
      permissionId: string;
    }
  /** Idempotent. */
  | {
      type: 'authorization.account.assignRole';
      accountId: string;
      roleId: string;
      assignedAt: Date;
    }
  /** Idempotent. */
  | {
      type: 'authorization.account.unassignRole';
      accountId: string;
      roleId: string;
    };

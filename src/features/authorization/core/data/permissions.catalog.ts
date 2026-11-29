import type { DeclaredPermission } from './Permission.type.js';

/**
 * Every permission of the Synple services. A service that checks a new permission declares
 * it here, by a pull request on this repository; the build synchronises the database with
 * this list (`pnpm permissions:sync`). Removing a permission here removes it from every
 * role. Names are `<resource>:<action>` (see `PERMISSION_NAME`), prefixed with the service
 * only when a resource name would be ambiguous.
 */
export const PERMISSION_CATALOG: readonly DeclaredPermission[] = [
  // identity
  {
    name: 'roles:read',
    description: 'Read the permissions, the roles and what each role grants.',
  },
  {
    name: 'roles:manage',
    description:
      'Create, change and delete roles, choose their permissions, and give roles to accounts.',
  },
  {
    name: 'accounts:read',
    description: 'List and search the accounts, and read their roles.',
  },
  {
    name: 'sessions:revoke',
    description: 'Sign an account out of every device.',
  },
];

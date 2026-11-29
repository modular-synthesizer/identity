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

  // api (Ruby): synthesizers and their parts
  {
    name: 'synthesizers:read',
    description:
      'Read the synthesizers the account is a member of, with their modules and cables.',
  },
  {
    name: 'synthesizers:write',
    description:
      'Create synthesizers, and change those the account may write: modules, cables, parameters, members.',
  },
  {
    name: 'members:search',
    description:
      'Search accounts by username, to invite them on a synthesizer.',
  },
  // api (Ruby): catalog of modules
  {
    name: 'blueprints:read',
    description: 'Read the blueprints of the modules.',
  },
  {
    name: 'blueprints:write',
    description:
      'Create, change and delete the blueprints of the modules, with their parameters, ports and controls.',
  },
  {
    name: 'blueprints:experimental',
    description: 'See and use the blueprints marked as experimental.',
  },
  {
    name: 'categories:read',
    description: 'Read the categories of blueprints.',
  },
  {
    name: 'categories:write',
    description: 'Create, change and delete the categories of blueprints.',
  },
  {
    name: 'generators:read',
    description: 'Read the generators.',
  },
  {
    name: 'generators:write',
    description: 'Create the generators.',
  },
];

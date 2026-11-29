import type { Decision } from '../../../shared/core/data/Decision.type.js';
import { accept, refuse } from '../../../shared/core/data/Decision.type.js';
import { PERMISSION_NAME, ROLES_MANAGE } from '../data/Constants.js';
import type { AuthorizationEffect } from '../data/Effect.type.js';
import type {
  DeclaredPermission,
  Permission,
} from '../data/Permission.type.js';
import { type AdminGrant, leavesNoAdmin } from '../shared/lastAdmin.js';

export type SyncCatalogError =
  'invalid-permission-name' | 'duplicate-permission' | 'last-admin';

export type SyncCatalogFct = (
  catalog: readonly DeclaredPermission[],
  /** The permissions in the database. */
  stored: readonly Permission[],
  /** Who holds `roles:manage` now. */
  adminGrants: readonly AdminGrant[],
  /** A fresh id per catalog entry, same order: used for the ones to add. */
  ids: readonly string[],
) => Decision<
  AuthorizationEffect,
  { added: string[]; described: string[]; removed: string[] },
  SyncCatalogError
>;

/**
 * Brings the stored permissions in line with the catalog: adds the new ones, updates the
 * descriptions, deletes the ones gone (and with them their place in every role). Refuses
 * a malformed catalog, and a removal of `roles:manage` that would lock everyone out.
 */
export const syncCatalog: SyncCatalogFct = (
  catalog,
  stored,
  adminGrants,
  ids,
) => {
  if (catalog.some(({ name }) => !PERMISSION_NAME.test(name))) {
    return refuse('invalid-permission-name');
  }
  const declared = new Map(catalog.map((p) => [p.name, p]));
  if (declared.size !== catalog.length) return refuse('duplicate-permission');

  const byName = new Map(stored.map((p) => [p.name, p]));
  const gone = stored.filter(({ name }) => !declared.has(name));
  if (
    gone.some(({ name }) => name === ROLES_MANAGE) &&
    leavesNoAdmin(adminGrants, { kind: 'permission' })
  ) {
    return refuse('last-admin');
  }

  const added = catalog.flatMap((permission, index) =>
    byName.has(permission.name) ? [] : [{ id: ids[index], ...permission }],
  );
  const described = catalog.filter(({ name, description }) => {
    const current = byName.get(name);
    return current !== undefined && current.description !== description;
  });

  return accept(
    {
      added: added.map(({ name }) => name),
      described: described.map(({ name }) => name),
      removed: gone.map(({ name }) => name),
    },
    [
      ...added.map((permission): AuthorizationEffect => ({
        type: 'authorization.permission.create',
        permission,
      })),
      ...described.map(({ name, description }): AuthorizationEffect => ({
        type: 'authorization.permission.describe',
        id: byName.get(name)!.id,
        description,
      })),
      ...gone.map(({ id }): AuthorizationEffect => ({
        type: 'authorization.permission.delete',
        id,
      })),
    ],
  );
};

import type { Database } from '../../../database/database.module.js';
import { newId } from '../../shared/shell/ids.js';
import type { DeclaredPermission } from '../core/data/Permission.type.js';
import { PERMISSION_CATALOG } from '../core/data/permissions.catalog.js';
import { syncCatalog } from '../core/processes/syncCatalog.process.js';
import { permissions } from './db/authorization.tables.js';
import { runAuthorizationEffect } from './effect.js';
import { adminGrants, lockRoles } from './queries.js';

export type CatalogSyncReport = {
  added: string[];
  described: string[];
  removed: string[];
};

/**
 * Brings the `permissions` table in line with the catalog, in one transaction. Throws,
 * changing nothing, on a malformed catalog or a removal that would lock everyone out.
 */
export function syncPermissionCatalog(
  db: Database,
  catalog: readonly DeclaredPermission[] = PERMISSION_CATALOG,
): Promise<CatalogSyncReport> {
  return db.transaction(async (tx) => {
    await lockRoles(tx);
    const decision = syncCatalog(
      catalog,
      await tx.select().from(permissions),
      await adminGrants(tx),
      catalog.map(() => newId()),
    );
    if (!decision.ok) {
      throw new Error(`permission catalog not synchronised: ${decision.error}`);
    }
    for (const effect of decision.effects) {
      await runAuthorizationEffect(tx, effect);
    }
    return decision.value;
  });
}

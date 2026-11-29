import { eq } from 'drizzle-orm';
import type { Database } from '../../../database/database.module.js';
import { normalizeEmail } from '../../accounts/core/shared/identifiers.js';
import { accounts } from '../../accounts/shell/db/accounts.table.js';
import { newId } from '../../shared/shell/ids.js';
import { ADMIN_ROLE_NAME } from '../core/data/Constants.js';
import { bootstrapAdmin as decide } from '../core/processes/bootstrapAdmin.process.js';
import { permissions, roles } from './db/authorization.tables.js';
import { runAuthorizationEffect } from './effect.js';
import { adminGrants, lockRoles } from './queries.js';

/**
 * Makes the account of `email` the first administrator, in one locked transaction. Run by
 * `pnpm admin:bootstrap`, after the permission catalog was synchronised.
 */
export function bootstrapAdmin(
  db: Database,
  email: string,
  now: Date,
): Promise<'promoted' | 'admin-exists'> {
  return db.transaction(async (tx) => {
    await lockRoles(tx);
    const [account] = await tx
      .select({ id: accounts.id })
      .from(accounts)
      .where(eq(accounts.email, normalizeEmail(email)));
    const [adminRole] = await tx
      .select()
      .from(roles)
      .where(eq(roles.name, ADMIN_ROLE_NAME));

    const decision = decide(
      account,
      await adminGrants(tx),
      adminRole,
      await tx.select().from(permissions),
      newId(),
      now,
    );
    if (!decision.ok) throw new Error(`no account has the email ${email}`);
    for (const effect of decision.effects) {
      await runAuthorizationEffect(tx, effect);
    }
    return decision.value.status;
  });
}

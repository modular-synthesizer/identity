import type { Database } from '../../../database/database.module.js';
import type { AccountsEffect } from '../core/data/Effect.type.js';
import { accounts } from './db/accounts.table.js';

/** Runs an accounts effect, within the caller's transaction. */
export async function runAccountsEffect(
  db: Database,
  effect: AccountsEffect,
): Promise<void> {
  switch (effect.type) {
    case 'accounts.account.create':
      await db.insert(accounts).values(effect.account);
      return;
  }
}

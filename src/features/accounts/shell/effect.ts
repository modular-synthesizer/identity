import { eq } from 'drizzle-orm';
import type { Database } from '../../../database/database.module.js';
import { isUniqueViolation } from '../../../database/errors.js';
import type { AccountsEffect } from '../core/data/Effect.type.js';
import { accounts } from './db/accounts.table.js';
import { accountProblems } from './http/account.errors.js';

/** Name of the unique constraint on `accounts.username_normalized` (see the migrations). */
const USERNAME_UNIQUE = 'accounts_usernameNormalized_unique';

/** Runs an accounts effect, within the caller's transaction. */
export async function runAccountsEffect(
  db: Database,
  effect: AccountsEffect,
): Promise<void> {
  switch (effect.type) {
    case 'accounts.account.create':
      try {
        await db.insert(accounts).values(effect.account);
      } catch (error) {
        // The process checked the username was free; this covers a concurrent request
        // taking it in between.
        if (isUniqueViolation(error, USERNAME_UNIQUE)) {
          throw accountProblems['username-taken']();
        }
        throw error;
      }
      return;
    case 'accounts.account.registrationNoticeSent':
      await db
        .update(accounts)
        .set({ registrationNoticeSentAt: effect.at })
        .where(eq(accounts.id, effect.id));
      return;
  }
}

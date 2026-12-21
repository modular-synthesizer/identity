import { eq } from 'drizzle-orm';
import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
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
    case 'accounts.account.updateProfile':
      try {
        await db
          .update(accounts)
          .set({ ...effect.profile, updatedAt: effect.updatedAt })
          .where(eq(accounts.id, effect.id));
      } catch (error) {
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
    case 'accounts.account.updatePassword':
      await db
        .update(accounts)
        .set({ passwordHash: effect.passwordHash, updatedAt: effect.updatedAt })
        .where(eq(accounts.id, effect.id));
      return;
  }
}

/** Runs the effects an accounts process decided, in order, in one transaction. */
@Injectable()
export class AccountsEffects {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  runAll(effects: AccountsEffect[]): Promise<void> {
    return this.db.transaction(async (tx) => {
      for (const effect of effects) {
        await runAccountsEffect(tx, effect);
      }
    });
  }
}

import { Inject, Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq, ne } from 'drizzle-orm';
import { Clock } from '../../../clock/clock.js';
import type { Database } from '../../../database/database.module.js';
import { sessionProblems } from '../../sessions/shell/http/session.errors.js';
import type { Account } from '../core/data/Account.type.js';
import { updateProfile } from '../core/processes/updateProfile.process.js';
import { normalizeUsername } from '../core/shared/identifiers.js';
import { accounts } from './db/accounts.table.js';
import { AccountsEffects } from './effect.js';
import { accountProblems } from './http/account.errors.js';
import {
  type AccountDto,
  toAccountDto,
  type UpdateProfileDto,
} from './http/account.dto.js';

@Injectable()
export class AccountsService {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    @Inject(AccountsEffects) private readonly effects: AccountsEffects,
    @Inject(Clock) private readonly clock: Clock,
  ) {}

  /** A plain read: no decision to make, hence no process. */
  async get(accountId: string): Promise<AccountDto> {
    return toAccountDto(await this.load(accountId));
  }

  async updateProfile(
    accountId: string,
    changes: UpdateProfileDto,
  ): Promise<AccountDto> {
    const account = await this.load(accountId);
    const [taken] =
      changes.username === undefined
        ? []
        : await this.db
            .select({ id: accounts.id })
            .from(accounts)
            .where(
              and(
                eq(
                  accounts.usernameNormalized,
                  normalizeUsername(changes.username),
                ),
                ne(accounts.id, accountId),
              ),
            );

    const decision = updateProfile(
      account,
      changes,
      { usernameTaken: taken !== undefined },
      this.clock.now(),
    );
    if (!decision.ok) throw accountProblems[decision.error]();

    await this.effects.runAll(decision.effects);
    return toAccountDto(decision.value.account);
  }

  private async load(accountId: string): Promise<Account> {
    const [account] = await this.db
      .select()
      .from(accounts)
      .where(eq(accounts.id, accountId));
    // Sessions are deleted with their account (cascade): this only covers a race.
    if (!account) throw sessionProblems.unauthenticated();
    return account;
  }
}

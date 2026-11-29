import { Inject, Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, eq, gt, like, ne, or, type SQL } from 'drizzle-orm';
import { Clock } from '../../../clock/clock.js';
import type { Database } from '../../../database/database.module.js';
import { permissionsOf, rolesOf } from '../../authorization/shell/queries.js';
import { sessionProblems } from '../../sessions/shell/http/session.errors.js';
import type { Account } from '../core/data/Account.type.js';
import { updateProfile } from '../core/processes/updateProfile.process.js';
import { normalizeUsername } from '../core/shared/identifiers.js';
import { accounts } from './db/accounts.table.js';
import { AccountsEffects } from './effect.js';
import { accountProblems } from './http/account.errors.js';
import {
  type AccountDetailsDto,
  type AccountPageDto,
  type ListAccountsQuery,
  toAccountDto,
  type UpdateProfileDto,
} from './http/account.dto.js';

/** `%`, `_` and `\` match literally in a `like` pattern. */
const escapeLike = (text: string) => text.replace(/[\\%_]/g, '\\$&');

@Injectable()
export class AccountsService {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    @Inject(AccountsEffects) private readonly effects: AccountsEffects,
    @Inject(Clock) private readonly clock: Clock,
  ) {}

  /** The signed-in user's account. A plain read: no decision to make, hence no process. */
  async getMine(accountId: string): Promise<AccountDetailsDto> {
    // Sessions are deleted with their account (cascade), but an access token outlives
    // its session by up to 5 minutes.
    const account = await this.find(accountId);
    if (!account) throw sessionProblems.unauthenticated();
    return this.details(account);
  }

  /** Any account, for an administrator. */
  async get(accountId: string): Promise<AccountDetailsDto> {
    const account = await this.find(accountId);
    if (!account) throw accountProblems['account-not-found']();
    return this.details(account);
  }

  /** A page of accounts, oldest first (UUIDv7 ids sort by creation). */
  async list({ q, cursor, limit }: ListAccountsQuery): Promise<AccountPageDto> {
    const filters: SQL[] = [];
    if (q !== undefined) {
      const prefix = `${escapeLike(q.toLowerCase())}%`;
      filters.push(
        or(
          like(accounts.email, prefix),
          like(accounts.usernameNormalized, prefix),
        )!,
      );
    }
    if (cursor !== undefined) filters.push(gt(accounts.id, cursor));

    const rows = await this.db
      .select()
      .from(accounts)
      .where(and(...filters))
      .orderBy(asc(accounts.id))
      .limit(limit + 1);
    const page = rows.slice(0, limit);
    const roles = await rolesOf(
      this.db,
      page.map(({ id }) => id),
    );
    return {
      items: page.map((account) => ({
        ...toAccountDto(account),
        roles: roles.get(account.id) ?? [],
      })),
      nextCursor: rows.length > limit ? page[page.length - 1].id : null,
    };
  }

  async updateProfile(
    accountId: string,
    changes: UpdateProfileDto,
  ): Promise<AccountDetailsDto> {
    const account = await this.find(accountId);
    if (!account) throw sessionProblems.unauthenticated();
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
    return this.details(decision.value.account);
  }

  private async find(accountId: string): Promise<Account | undefined> {
    const [account] = await this.db
      .select()
      .from(accounts)
      .where(eq(accounts.id, accountId));
    return account;
  }

  private async details(account: Account): Promise<AccountDetailsDto> {
    const [roles, permissions] = await Promise.all([
      rolesOf(this.db, [account.id]),
      permissionsOf(this.db, account.id),
    ]);
    return {
      ...toAccountDto(account),
      roles: roles.get(account.id) ?? [],
      permissions,
    };
  }
}

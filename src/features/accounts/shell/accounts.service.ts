import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { eq } from 'drizzle-orm';
import type { Database } from '../../../database/database.module.js';
import { sessionProblems } from '../../sessions/shell/http/session.errors.js';
import { accounts } from './db/accounts.table.js';
import { type AccountDto, toAccountDto } from './http/account.dto.js';

@Injectable()
export class AccountsService {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  /** A plain read: no decision to make, hence no process. */
  async get(accountId: string): Promise<AccountDto> {
    const [account] = await this.db
      .select()
      .from(accounts)
      .where(eq(accounts.id, accountId));
    // Sessions are deleted with their account (cascade): this only covers a race.
    if (!account) throw sessionProblems.unauthenticated();
    return toAccountDto(account);
  }
}

import { Inject, Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { AccessTokens } from '../../../access-tokens/access-tokens.js';
import { Clock } from '../../../clock/clock.js';
import type { Database } from '../../../database/database.module.js';
import { eq } from 'drizzle-orm';
import { accounts } from '../../accounts/shell/db/accounts.table.js';
import { permissionsOf } from '../../authorization/shell/queries.js';
import { newId } from '../../shared/shell/ids.js';
import { accessClaims } from '../core/shared/accessToken.js';
import type { AccessTokenDto } from './http/session.dto.js';
import { sessionProblems } from './http/session.errors.js';

/** Issues the access token of a session, with the username and permissions its account has now. */
@Injectable()
export class AccessTokenIssuer {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    @Inject(AccessTokens) private readonly tokens: AccessTokens,
    @Inject(Clock) private readonly clock: Clock,
  ) {}

  async issue(session: {
    id: string;
    accountId: string;
  }): Promise<AccessTokenDto> {
    const [[account], permissions] = await Promise.all([
      this.db
        .select({ username: accounts.username })
        .from(accounts)
        .where(eq(accounts.id, session.accountId)),
      permissionsOf(this.db, session.accountId),
    ]);
    // Sessions are deleted with their account (cascade): this only covers a race.
    if (!account) throw sessionProblems.unauthenticated();
    const claims = accessClaims(
      {
        accountId: session.accountId,
        username: account.username,
        sessionId: session.id,
        permissions,
      },
      newId(),
      this.clock.now(),
    );
    return {
      accessToken: await this.tokens.sign(claims),
      accessExpiresAt: new Date(claims.exp * 1000).toISOString(),
    };
  }
}

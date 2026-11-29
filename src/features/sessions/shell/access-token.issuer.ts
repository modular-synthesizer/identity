import { Inject, Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { AccessTokens } from '../../../access-tokens/access-tokens.js';
import { Clock } from '../../../clock/clock.js';
import type { Database } from '../../../database/database.module.js';
import { permissionsOf } from '../../authorization/shell/queries.js';
import { newId } from '../../shared/shell/ids.js';
import { accessClaims } from '../core/shared/accessToken.js';
import type { AccessTokenDto } from './http/session.dto.js';

/** Issues the access token of a session, with the permissions its account holds now. */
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
    const claims = accessClaims(
      {
        accountId: session.accountId,
        sessionId: session.id,
        permissions: await permissionsOf(this.db, session.accountId),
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

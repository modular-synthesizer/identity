import { Inject, Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { eq } from 'drizzle-orm';
import { Clock } from '../../../clock/clock.js';
import type { Database } from '../../../database/database.module.js';
import { normalizeEmail } from '../../accounts/core/shared/identifiers.js';
import { verifyPasswordOrDummy } from '../../accounts/shell/crypto/password.js';
import { accounts } from '../../accounts/shell/db/accounts.table.js';
import { newId } from '../../shared/shell/ids.js';
import { generateSecretToken, hashSecret } from '../../shared/shell/secrets.js';
import type { Session } from '../core/data/Session.type.js';
import { authenticate } from '../core/processes/authenticate.process.js';
import { signIn } from '../core/processes/signIn.process.js';
import { signOut } from '../core/processes/signOut.process.js';
import { revokeAll } from '../core/processes/revokeAll.process.js';
import { accountProblems } from '../../accounts/shell/http/account.errors.js';
import { sessions } from './db/sessions.table.js';
import { AccessTokenIssuer } from './access-token.issuer.js';
import { SessionsEffects } from './effect.js';
import { sessionProblems } from './http/session.errors.js';
import type { AccessTokenDto, SessionDto } from './http/session.dto.js';

@Injectable()
export class SessionsService {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    @Inject(SessionsEffects) private readonly effects: SessionsEffects,
    @Inject(Clock) private readonly clock: Clock,
    @Inject(AccessTokenIssuer) private readonly issuer: AccessTokenIssuer,
  ) {}

  async signIn(email: string, password: string): Promise<SessionDto> {
    const [account] = await this.db
      .select({ id: accounts.id, passwordHash: accounts.passwordHash })
      .from(accounts)
      .where(eq(accounts.email, normalizeEmail(email)));
    const passwordMatches = await verifyPasswordOrDummy(
      account?.passwordHash,
      password,
    );
    const token = generateSecretToken();

    const decision = signIn(
      account,
      passwordMatches,
      { id: newId(), tokenHash: hashSecret(token) },
      this.clock.now(),
    );
    if (!decision.ok) throw sessionProblems[decision.error]();

    await this.effects.runAll(decision.effects);
    const { session } = decision.value;
    return {
      refreshToken: token,
      refreshExpiresAt: session.expiresAt.toISOString(),
      ...(await this.issuer.issue(session)),
    };
  }

  /**
   * The valid session of a refresh token, its use recorded; throws `session/unauthenticated`
   * otherwise.
   */
  async authenticate(token: string | undefined): Promise<Session> {
    const [session] =
      token === undefined
        ? []
        : await this.db
            .select()
            .from(sessions)
            .where(eq(sessions.tokenHash, hashSecret(token)));

    const decision = authenticate(session, this.clock.now());
    if (!decision.ok) throw sessionProblems[decision.error]();

    await this.effects.runAll(decision.effects);
    return decision.value.session;
  }

  /** A new access token for a session already authenticated by its refresh token. */
  refresh(session: Session): Promise<AccessTokenDto> {
    return this.issuer.issue(session);
  }

  /** Deletes every session of an account. */
  async revokeAll(accountId: string): Promise<void> {
    const [account] = await this.db
      .select({ id: accounts.id })
      .from(accounts)
      .where(eq(accounts.id, accountId));
    const decision = revokeAll(account);
    if (!decision.ok) throw accountProblems[decision.error]();
    await this.effects.runAll(decision.effects);
  }

  /** Deletes the session: its refresh token stops working at once. */
  async signOut(sessionId: string): Promise<void> {
    await this.effects.runAll(signOut({ id: sessionId }).effects);
  }
}

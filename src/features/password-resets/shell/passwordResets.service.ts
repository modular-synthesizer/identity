import { Inject, Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { eq } from 'drizzle-orm';
import { randomBytes } from 'node:crypto';
import { Clock } from '../../../clock/clock.js';
import type { Database } from '../../../database/database.module.js';
import { normalizeEmail } from '../../accounts/core/shared/identifiers.js';
import { hashPassword } from '../../accounts/shell/crypto/password.js';
import { accounts } from '../../accounts/shell/db/accounts.table.js';
import { AccessTokenIssuer } from '../../sessions/shell/access-token.issuer.js';
import type { SessionDto } from '../../sessions/shell/http/session.dto.js';
import {
  CODE_RANDOM_BYTES,
  generateCode,
  normalizeCodeInput,
} from '../../shared/core/shared/confirmationCode.js';
import { newId } from '../../shared/shell/ids.js';
import {
  generateSecretToken,
  hashSecret,
  secretMatchesHash,
} from '../../shared/shell/secrets.js';
import { completeReset } from '../core/processes/completeReset.process.js';
import { requestReset } from '../core/processes/requestReset.process.js';
import { passwordResets } from './db/passwordResets.table.js';
import { PasswordResetsEffects } from './effect.js';
import { passwordResetProblems } from './http/passwordReset.errors.js';

/**
 * Each use case follows the same steps: read what the process needs, draw the secrets,
 * let the process decide, run its effects, and shape the answer.
 */
@Injectable()
export class PasswordResetsService {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    @Inject(PasswordResetsEffects)
    private readonly effects: PasswordResetsEffects,
    @Inject(Clock) private readonly clock: Clock,
    @Inject(AccessTokenIssuer) private readonly issuer: AccessTokenIssuer,
  ) {}

  async request(email: string): Promise<void> {
    const state = await this.find(email);
    const code = generateCode(randomBytes(CODE_RANDOM_BYTES));

    const decision = requestReset(
      state,
      { id: newId(), code, codeHash: hashSecret(code) },
      this.clock.now(),
    );
    await this.effects.runAll(decision.effects);
  }

  async complete(
    email: string,
    codeInput: string,
    password: string,
  ): Promise<SessionDto> {
    const state = await this.find(email);
    const codeMatches =
      state.reset !== undefined &&
      secretMatchesHash(normalizeCodeInput(codeInput), state.reset.codeHash);
    const sessionToken = generateSecretToken();

    const decision = completeReset(
      state,
      codeMatches,
      // argon2id is costly on purpose: only paid when the code is right.
      codeMatches ? await hashPassword(password) : '',
      { sessionId: newId(), sessionTokenHash: hashSecret(sessionToken) },
      this.clock.now(),
    );
    // Run even on refusal: a wrong code still costs an attempt.
    await this.effects.runAll(decision.effects);
    if (!decision.ok) throw passwordResetProblems[decision.error]();

    const { session } = decision.value;
    return {
      refreshToken: sessionToken,
      refreshExpiresAt: session.expiresAt.toISOString(),
      ...(await this.issuer.issue(session)),
    };
  }

  /** The account of the email, and its reset in progress, if any. */
  private async find(email: string) {
    const [account] = await this.db
      .select({ id: accounts.id, email: accounts.email })
      .from(accounts)
      .where(eq(accounts.email, normalizeEmail(email)));
    if (!account) return { account: undefined, reset: undefined };
    const [reset] = await this.db
      .select()
      .from(passwordResets)
      .where(eq(passwordResets.accountId, account.id));
    return { account, reset };
  }
}

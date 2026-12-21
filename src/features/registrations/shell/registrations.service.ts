import { Inject, Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { eq } from 'drizzle-orm';
import { randomBytes } from 'node:crypto';
import { Clock } from '../../../clock/clock.js';
import type { Database } from '../../../database/database.module.js';
import {
  normalizeEmail,
  normalizeUsername,
} from '../../accounts/core/shared/identifiers.js';
import { accounts } from '../../accounts/shell/db/accounts.table.js';
import { accountProblems } from '../../accounts/shell/http/account.errors.js';
import { hashPassword } from '../../accounts/shell/crypto/password.js';
import { toAccountDto } from '../../accounts/shell/http/account.dto.js';
import { defaultRoleIds } from '../../authorization/shell/queries.js';
import { AccessTokenIssuer } from '../../sessions/shell/access-token.issuer.js';
import { newId } from '../../shared/shell/ids.js';
import {
  generateSecretToken,
  hashSecret,
  secretMatchesHash,
} from '../../shared/shell/secrets.js';
import { complete } from '../core/processes/complete.process.js';
import { confirm } from '../core/processes/confirm.process.js';
import { preRegister } from '../core/processes/preRegister.process.js';
import {
  CODE_RANDOM_BYTES,
  generateCode,
  normalizeCodeInput,
} from '../../shared/core/shared/confirmationCode.js';
import { preRegistrations } from './db/preRegistrations.table.js';
import { RegistrationsEffects } from './effect.js';
import { registrationProblems } from './http/registration.errors.js';
import type {
  CompleteDto,
  CompletionDto,
  ConfirmationDto,
} from './http/registrations.dto.js';

const completionProblems = { ...registrationProblems, ...accountProblems };

/**
 * Each use case follows the same steps: read what the process needs, draw the secrets,
 * let the process decide, run its effects, and shape the answer.
 */
@Injectable()
export class RegistrationsService {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    @Inject(RegistrationsEffects)
    private readonly effects: RegistrationsEffects,
    @Inject(Clock) private readonly clock: Clock,
    @Inject(AccessTokenIssuer) private readonly issuer: AccessTokenIssuer,
  ) {}

  async preRegister(rawEmail: string): Promise<void> {
    const email = normalizeEmail(rawEmail);
    const [[preRegistration], [account]] = await Promise.all([
      this.db
        .select()
        .from(preRegistrations)
        .where(eq(preRegistrations.email, email)),
      this.db
        .select({
          id: accounts.id,
          registrationNoticeSentAt: accounts.registrationNoticeSentAt,
        })
        .from(accounts)
        .where(eq(accounts.email, email)),
    ]);
    const code = generateCode(randomBytes(CODE_RANDOM_BYTES));

    const decision = preRegister(
      email,
      { preRegistration, account },
      { id: newId(), code, codeHash: hashSecret(code) },
      this.clock.now(),
    );
    await this.effects.runAll(decision.effects);
  }

  async confirm(email: string, codeInput: string): Promise<ConfirmationDto> {
    const [preRegistration] = await this.db
      .select()
      .from(preRegistrations)
      .where(eq(preRegistrations.email, normalizeEmail(email)));
    const codeMatches =
      preRegistration !== undefined &&
      secretMatchesHash(
        normalizeCodeInput(codeInput),
        preRegistration.codeHash,
      );
    const completionToken = generateSecretToken();

    const decision = confirm(
      preRegistration,
      codeMatches,
      hashSecret(completionToken),
      this.clock.now(),
    );
    // Run even on refusal: a wrong code still costs an attempt.
    await this.effects.runAll(decision.effects);
    if (!decision.ok) throw registrationProblems[decision.error]();
    return {
      completionToken,
      expiresAt: decision.value.completionTokenExpiresAt.toISOString(),
    };
  }

  async complete(
    completionToken: string | undefined,
    body: CompleteDto,
  ): Promise<CompletionDto> {
    if (completionToken === undefined)
      throw registrationProblems['invalid-completion-token']();

    const [preRegistration] = await this.db
      .select()
      .from(preRegistrations)
      .where(
        eq(preRegistrations.completionTokenHash, hashSecret(completionToken)),
      );
    const [taken] = await this.db
      .select({ id: accounts.id })
      .from(accounts)
      .where(eq(accounts.usernameNormalized, normalizeUsername(body.username)));
    const sessionToken = generateSecretToken();

    const decision = complete(
      preRegistration,
      {
        usernameTaken: taken !== undefined,
        defaultRoleIds: await defaultRoleIds(this.db),
      },
      {
        username: body.username,
        passwordHash: await hashPassword(body.password),
      },
      {
        accountId: newId(),
        sessionId: newId(),
        sessionTokenHash: hashSecret(sessionToken),
      },
      this.clock.now(),
    );
    if (!decision.ok) throw completionProblems[decision.error]();

    await this.effects.runAll(decision.effects);
    const { session, account } = decision.value;
    return {
      refreshToken: sessionToken,
      refreshExpiresAt: session.expiresAt.toISOString(),
      // After the commit: the token carries the roles the transaction gave the account.
      ...(await this.issuer.issue(session)),
      account: toAccountDto(account),
    };
  }
}

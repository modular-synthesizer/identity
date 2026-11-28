import { normalizeEmail } from '../../../accounts/core/shared/identifiers.js';
import type { Decision } from '../../../shared/core/data/Decision.type.js';
import { accept } from '../../../shared/core/data/Decision.type.js';
import {
  CODE_ATTEMPTS,
  CODE_VALIDITY_MS,
  MAIL_COOLDOWN_MS,
} from '../data/Constants.js';
import type { RegistrationsEffect } from '../data/Effect.type.js';
import type { PreRegistration } from '../data/PreRegistration.type.js';

/** What the shell found for the email. */
export type PreRegistrationState = {
  preRegistration: PreRegistration | undefined;
  account: { id: string; registrationNoticeSentAt: Date | null } | undefined;
};

/** Fresh secrets drawn by the shell: the core never draws randomness itself. */
export type PreRegistrationSecrets = {
  id: string;
  code: string;
  codeHash: string;
};

export type PreRegisterFct = (
  rawEmail: string,
  state: PreRegistrationState,
  secrets: PreRegistrationSecrets,
  now: Date,
) => Decision<RegistrationsEffect>;

const coolingDown = (lastSentAt: Date | null, now: Date) =>
  lastSentAt !== null &&
  now.getTime() - lastSentAt.getTime() < MAIL_COOLDOWN_MS;

/**
 * Starts (or restarts) a registration. It never refuses: the caller always answers the
 * same, so that nobody learns whether an email is registered. What differs is the mail:
 * - an existing account gets a "you already have an account" notice;
 * - a registration in progress gets a new code (attempts reset, completion token dropped);
 * - an unknown email gets a pending registration and a code.
 * At most one mail per minute per address: within that delay, nothing happens.
 */
export const preRegister: PreRegisterFct = (
  rawEmail,
  { preRegistration, account },
  { id, code, codeHash },
  now,
) => {
  const email = normalizeEmail(rawEmail);

  if (account) {
    if (coolingDown(account.registrationNoticeSentAt, now))
      return accept(undefined, []);
    return accept(undefined, [
      {
        type: 'accounts.account.registrationNoticeSent',
        id: account.id,
        at: now,
      },
      { type: 'registrations.accountExists.send', email },
    ]);
  }

  const codeExpiresAt = new Date(now.getTime() + CODE_VALIDITY_MS);
  const sendCode: RegistrationsEffect = {
    type: 'registrations.code.send',
    email,
    code,
    validityMinutes: CODE_VALIDITY_MS / 60_000,
  };

  if (preRegistration) {
    if (coolingDown(preRegistration.lastCodeSentAt, now))
      return accept(undefined, []);
    return accept(undefined, [
      {
        type: 'registrations.preRegistration.restart',
        id: preRegistration.id,
        codeHash,
        codeExpiresAt,
        codeAttemptsRemaining: CODE_ATTEMPTS,
        lastCodeSentAt: now,
      },
      sendCode,
    ]);
  }

  return accept(undefined, [
    {
      type: 'registrations.preRegistration.create',
      preRegistration: {
        id,
        email,
        codeHash,
        codeExpiresAt,
        codeAttemptsRemaining: CODE_ATTEMPTS,
        lastCodeSentAt: now,
        completionTokenHash: null,
        completionTokenExpiresAt: null,
        createdAt: now,
      },
    },
    sendCode,
  ]);
};

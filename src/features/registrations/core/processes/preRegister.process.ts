import { normalizeEmail } from '../../../accounts/core/shared/identifiers.js';
import type { Decision } from '../../../shared/core/data/Decision.type.js';
import { accept } from '../../../shared/core/data/Decision.type.js';
import { CODE_ATTEMPTS, CODE_VALIDITY_MS } from '../data/Constants.js';
import type { RegistrationsEffect } from '../data/Effect.type.js';

/** Fresh secrets drawn by the shell: the core never draws randomness itself. */
export type PreRegistrationSecrets = {
  id: string;
  code: string;
  codeHash: string;
};

export type PreRegisterFct = (
  rawEmail: string,
  secrets: PreRegistrationSecrets,
  now: Date,
) => Decision<RegistrationsEffect>;

/**
 * Starts a registration: stores the pending registration and mails the code.
 * Restarting one, the 60 s cooldown and known accounts come with lot 4.
 */
export const preRegister: PreRegisterFct = (
  rawEmail,
  { id, code, codeHash },
  now,
) => {
  const email = normalizeEmail(rawEmail);
  return accept(undefined, [
    {
      type: 'registrations.preRegistration.create',
      preRegistration: {
        id,
        email,
        codeHash,
        codeExpiresAt: new Date(now.getTime() + CODE_VALIDITY_MS),
        codeAttemptsRemaining: CODE_ATTEMPTS,
        lastCodeSentAt: now,
        completionTokenHash: null,
        completionTokenExpiresAt: null,
        createdAt: now,
      },
    },
    {
      type: 'registrations.code.send',
      email,
      code,
      validityMinutes: CODE_VALIDITY_MS / 60_000,
    },
  ]);
};

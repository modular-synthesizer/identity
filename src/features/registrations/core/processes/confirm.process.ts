import type { Decision } from '../../../shared/core/data/Decision.type.js';
import { accept, refuse } from '../../../shared/core/data/Decision.type.js';
import { COMPLETION_TOKEN_VALIDITY_MS } from '../data/Constants.js';
import type { RegistrationsEffect } from '../data/Effect.type.js';
import type { PreRegistration } from '../data/PreRegistration.type.js';

export type ConfirmError = 'invalid-code' | 'code-expired' | 'code-exhausted';

export type ConfirmFct = (
  preRegistration: PreRegistration | undefined,
  /** Whether the typed code matches `codeHash`: hashing is the shell's job. */
  codeMatches: boolean,
  completionTokenHash: string,
  now: Date,
) => Decision<
  RegistrationsEffect,
  { completionTokenExpiresAt: Date },
  ConfirmError
>;

/**
 * Trades a matching code for a completion token.
 * - An unknown email and a wrong code are the same refusal, so the answer reveals nothing.
 * - Exhausted (no attempt left) and expired codes are refused even when they match; both
 *   mean "request a new code", exhaustion is reported first.
 * - A wrong code costs an attempt; the last one invalidates the code.
 */
export const confirm: ConfirmFct = (
  preRegistration,
  codeMatches,
  completionTokenHash,
  now,
) => {
  if (!preRegistration) return refuse('invalid-code');
  if (preRegistration.codeAttemptsRemaining <= 0)
    return refuse('code-exhausted');
  if (preRegistration.codeExpiresAt <= now) return refuse('code-expired');

  if (!codeMatches) {
    const attemptFailed: RegistrationsEffect = {
      type: 'registrations.code.attemptFailed',
      id: preRegistration.id,
    };
    const lastAttempt = preRegistration.codeAttemptsRemaining === 1;
    return refuse(lastAttempt ? 'code-exhausted' : 'invalid-code', [
      attemptFailed,
    ]);
  }

  const completionTokenExpiresAt = new Date(
    now.getTime() + COMPLETION_TOKEN_VALIDITY_MS,
  );
  return accept({ completionTokenExpiresAt }, [
    {
      type: 'registrations.preRegistration.confirm',
      id: preRegistration.id,
      completionTokenHash,
      completionTokenExpiresAt,
    },
  ]);
};

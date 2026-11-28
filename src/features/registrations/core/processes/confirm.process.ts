import type { Decision } from '../../../shared/core/data/Decision.type.js';
import { accept, refuse } from '../../../shared/core/data/Decision.type.js';
import { COMPLETION_TOKEN_VALIDITY_MS } from '../data/Constants.js';
import type { RegistrationsEffect } from '../data/Effect.type.js';
import type { PreRegistration } from '../data/PreRegistration.type.js';

export type ConfirmFct = (
  preRegistration: PreRegistration | undefined,
  /** Whether the typed code matches `codeHash`: hashing is the shell's job. */
  codeMatches: boolean,
  completionTokenHash: string,
  now: Date,
) => Decision<RegistrationsEffect, { completionTokenExpiresAt: Date }, 'invalid-code'>;

/**
 * Trades a matching code for a completion token. An unknown email and a wrong code are
 * the same refusal, so that the answer reveals nothing. Expiry and attempts: lot 3.
 */
export const confirm: ConfirmFct = (preRegistration, codeMatches, completionTokenHash, now) => {
  if (!preRegistration || !codeMatches) return refuse('invalid-code');

  const completionTokenExpiresAt = new Date(now.getTime() + COMPLETION_TOKEN_VALIDITY_MS);
  return accept({ completionTokenExpiresAt }, [
    {
      type: 'registrations.preRegistration.confirm',
      id: preRegistration.id,
      completionTokenHash,
      completionTokenExpiresAt,
    },
  ]);
};

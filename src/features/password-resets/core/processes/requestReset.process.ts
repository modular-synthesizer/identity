import type { Decision } from '../../../shared/core/data/Decision.type.js';
import { accept } from '../../../shared/core/data/Decision.type.js';
import {
  CODE_ATTEMPTS,
  CODE_VALIDITY_MS,
  MAIL_COOLDOWN_MS,
} from '../data/Constants.js';
import type { PasswordResetsEffect } from '../data/Effect.type.js';
import type { PasswordReset } from '../data/PasswordReset.type.js';

/** What the shell found for the email. */
export type ResetRequestState = {
  account: { id: string; email: string } | undefined;
  reset: PasswordReset | undefined;
};

/** Fresh secrets drawn by the shell: the core never draws randomness itself. */
export type ResetRequestSecrets = {
  id: string;
  code: string;
  codeHash: string;
};

export type RequestResetFct = (
  state: ResetRequestState,
  secrets: ResetRequestSecrets,
  now: Date,
) => Decision<PasswordResetsEffect>;

/**
 * Starts (or restarts) a password reset. It never refuses: the caller always answers the
 * same, so that nobody learns whether an email has an account.
 * - An email without an account gets nothing, not even a mail.
 * - An account gets a code; a reset in progress keeps its identity but gets a new code
 *   (new expiry, attempts reset), the old one no longer works.
 * At most one code mail per minute per account: within that delay, nothing happens.
 */
export const requestReset: RequestResetFct = (
  { account, reset },
  { id, code, codeHash },
  now,
) => {
  if (!account) return accept(undefined, []);
  if (
    reset &&
    now.getTime() - reset.lastCodeSentAt.getTime() < MAIL_COOLDOWN_MS
  ) {
    return accept(undefined, []);
  }

  return accept(undefined, [
    {
      type: 'passwordResets.reset.save',
      reset: {
        id: reset?.id ?? id,
        accountId: account.id,
        codeHash,
        codeExpiresAt: new Date(now.getTime() + CODE_VALIDITY_MS),
        codeAttemptsRemaining: CODE_ATTEMPTS,
        lastCodeSentAt: now,
        createdAt: reset?.createdAt ?? now,
      },
    },
    {
      type: 'passwordResets.code.send',
      email: account.email,
      code,
      validityMinutes: CODE_VALIDITY_MS / 60_000,
    },
  ]);
};

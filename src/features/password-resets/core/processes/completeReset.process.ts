import type { Session } from '../../../sessions/core/data/Session.type.js';
import type { Decision } from '../../../shared/core/data/Decision.type.js';
import { accept, refuse } from '../../../shared/core/data/Decision.type.js';
import { openSession } from '../../../sessions/core/shared/session.js';
import type { PasswordResetsEffect } from '../data/Effect.type.js';
import type { PasswordReset } from '../data/PasswordReset.type.js';

/** What the shell found for the email. */
export type ResetCompletionState = {
  account: { id: string; email: string } | undefined;
  reset: PasswordReset | undefined;
};

/** Fresh identifiers drawn by the shell. */
export type ResetCompletionSecrets = {
  sessionId: string;
  sessionTokenHash: string;
};

export type CompleteResetError =
  'invalid-code' | 'code-expired' | 'code-exhausted';

export type CompleteResetFct = (
  state: ResetCompletionState,
  /** Whether the typed code matches `codeHash`: hashing is the shell's job. */
  codeMatches: boolean,
  passwordHash: string,
  secrets: ResetCompletionSecrets,
  now: Date,
) => Decision<PasswordResetsEffect, { session: Session }, CompleteResetError>;

/**
 * Trades a matching code for a new password, and signs the user in; the shell runs the
 * effects in one transaction, then mails the notice.
 * - An unknown email, an account without a reset and a wrong code are the same refusal, so
 *   the answer reveals nothing.
 * - Exhausted (no attempt left) and expired codes are refused even when they match; both
 *   mean "request a new code", exhaustion is reported first.
 * - A wrong code costs an attempt; the last one invalidates the code.
 * - Every session of the account is deleted before the new one is opened: whoever used the
 *   account is signed out (their access tokens still work until they expire, 5 minutes).
 */
export const completeReset: CompleteResetFct = (
  { account, reset },
  codeMatches,
  passwordHash,
  { sessionId, sessionTokenHash },
  now,
) => {
  if (!account || !reset) return refuse('invalid-code');
  if (reset.codeAttemptsRemaining <= 0) return refuse('code-exhausted');
  if (reset.codeExpiresAt <= now) return refuse('code-expired');

  if (!codeMatches) {
    const lastAttempt = reset.codeAttemptsRemaining === 1;
    return refuse(lastAttempt ? 'code-exhausted' : 'invalid-code', [
      { type: 'passwordResets.code.attemptFailed', id: reset.id },
    ]);
  }

  const session = openSession(
    { id: sessionId, tokenHash: sessionTokenHash },
    account.id,
    now,
  );
  return accept({ session }, [
    {
      type: 'passwordResets.reset.consume',
      id: reset.id,
      codeHash: reset.codeHash,
    },
    {
      type: 'accounts.account.updatePassword',
      id: account.id,
      passwordHash,
      updatedAt: now,
    },
    { type: 'sessions.session.deleteAllOfAccount', accountId: account.id },
    { type: 'sessions.session.create', session },
    {
      type: 'passwordResets.passwordChanged.send',
      email: account.email,
      changedAt: now,
    },
  ]);
};

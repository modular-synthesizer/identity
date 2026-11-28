import type { Account } from '../../../accounts/core/data/Account.type.js';
import { normalizeUsername } from '../../../accounts/core/shared/identifiers.js';
import type { Session } from '../../../sessions/core/data/Session.type.js';
import { openSession } from '../../../sessions/core/shared/session.js';
import type { Decision } from '../../../shared/core/data/Decision.type.js';
import { accept, refuse } from '../../../shared/core/data/Decision.type.js';
import type { RegistrationsEffect } from '../data/Effect.type.js';
import type { PreRegistration } from '../data/PreRegistration.type.js';

export type CompletionProfile = { username: string; passwordHash: string };

/** Fresh identifiers drawn by the shell. */
export type CompletionSecrets = {
  accountId: string;
  sessionId: string;
  sessionTokenHash: string;
};

export type CompleteFct = (
  /** The pre-registration whose completion token was presented, if any. */
  preRegistration: PreRegistration | undefined,
  profile: CompletionProfile,
  secrets: CompletionSecrets,
  now: Date,
) => Decision<
  RegistrationsEffect,
  { account: Account; session: Session },
  'invalid-completion-token'
>;

/**
 * Creates the account, closes the pre-registration and signs the user in: the shell runs
 * the three effects in one transaction. Token expiry and username conflicts: lot 5.
 */
export const complete: CompleteFct = (
  preRegistration,
  profile,
  secrets,
  now,
) => {
  if (!preRegistration) return refuse('invalid-completion-token');

  const account: Account = {
    id: secrets.accountId,
    email: preRegistration.email,
    username: profile.username,
    usernameNormalized: normalizeUsername(profile.username),
    passwordHash: profile.passwordHash,
    createdAt: now,
    updatedAt: now,
  };
  const session = openSession(
    { id: secrets.sessionId, tokenHash: secrets.sessionTokenHash },
    account.id,
    now,
  );

  return accept({ account, session }, [
    { type: 'accounts.account.create', account },
    { type: 'registrations.preRegistration.delete', id: preRegistration.id },
    { type: 'sessions.session.create', session },
  ]);
};

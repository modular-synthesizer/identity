import type { Account } from '../../../accounts/core/data/Account.type.js';
import { storeProfile } from '../../../accounts/core/shared/profile.js';
import type { Session } from '../../../sessions/core/data/Session.type.js';
import { openSession } from '../../../sessions/core/shared/session.js';
import type { Decision } from '../../../shared/core/data/Decision.type.js';
import { accept, refuse } from '../../../shared/core/data/Decision.type.js';
import type { RegistrationsEffect } from '../data/Effect.type.js';
import type { PreRegistration } from '../data/PreRegistration.type.js';

export type CompletionProfile = { username: string; passwordHash: string };

/** What the shell found out about existing accounts and roles. */
export type CompletionContext = {
  usernameTaken: boolean;
  /** The roles marked as default: the new account receives them. */
  defaultRoleIds: readonly string[];
};

/** Fresh identifiers drawn by the shell. */
export type CompletionSecrets = {
  accountId: string;
  sessionId: string;
  sessionTokenHash: string;
};

export type CompleteError = 'invalid-completion-token' | 'username-taken';

export type CompleteFct = (
  /** The pre-registration whose completion token was presented, if any. */
  preRegistration: PreRegistration | undefined,
  context: CompletionContext,
  profile: CompletionProfile,
  secrets: CompletionSecrets,
  now: Date,
) => Decision<
  RegistrationsEffect,
  { account: Account; session: Session },
  CompleteError
>;

/**
 * Consumes the completion token, creates the account, gives it the default roles and signs
 * the user in; the shell runs the effects in one transaction.
 * - The token must exist and be unexpired (one hour after the confirmation).
 * - A taken username (case ignored) is refused without consuming the token, so the user
 *   can retry with another one.
 * - Consuming comes first: if a concurrent request consumed the token meanwhile, the
 *   shell aborts before creating anything.
 */
export const complete: CompleteFct = (
  preRegistration,
  context,
  profile,
  secrets,
  now,
) => {
  if (
    !preRegistration?.completionTokenHash ||
    !preRegistration.completionTokenExpiresAt ||
    preRegistration.completionTokenExpiresAt <= now
  ) {
    return refuse('invalid-completion-token');
  }
  if (context.usernameTaken) return refuse('username-taken');

  const account: Account = {
    id: secrets.accountId,
    email: preRegistration.email,
    ...storeProfile({ username: profile.username }),
    passwordHash: profile.passwordHash,
    registrationNoticeSentAt: null,
    createdAt: now,
    updatedAt: now,
  };
  const session = openSession(
    { id: secrets.sessionId, tokenHash: secrets.sessionTokenHash },
    account.id,
    now,
  );

  return accept({ account, session }, [
    {
      type: 'registrations.preRegistration.consume',
      id: preRegistration.id,
      completionTokenHash: preRegistration.completionTokenHash,
    },
    { type: 'accounts.account.create', account },
    ...context.defaultRoleIds.map((roleId): RegistrationsEffect => ({
      type: 'authorization.account.assignRole',
      accountId: account.id,
      roleId,
      assignedAt: now,
    })),
    { type: 'sessions.session.create', session },
  ]);
};

import type { Decision } from '../../../shared/core/data/Decision.type.js';
import { accept, refuse } from '../../../shared/core/data/Decision.type.js';
import type { SessionsEffect } from '../data/Effect.type.js';
import type { Session } from '../data/Session.type.js';
import { openSession } from '../shared/session.js';

export type SignInFct = (
  /** The account of the given email, if any. */
  account: { id: string } | undefined,
  /**
   * Whether the password matches. The shell checks it against a dummy hash when the
   * account is unknown, so that both cases take the same time.
   */
  passwordMatches: boolean,
  secrets: { id: string; tokenHash: string },
  now: Date,
) => Decision<SessionsEffect, { session: Session }, 'invalid-credentials'>;

/** Opens a session. An unknown email and a wrong password are the same refusal. */
export const signIn: SignInFct = (account, passwordMatches, secrets, now) => {
  if (!account || !passwordMatches) return refuse('invalid-credentials');

  const session = openSession(secrets, account.id, now);
  return accept({ session }, [{ type: 'sessions.session.create', session }]);
};

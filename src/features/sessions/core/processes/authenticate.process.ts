import type { Decision } from '../../../shared/core/data/Decision.type.js';
import { accept, refuse } from '../../../shared/core/data/Decision.type.js';
import type { SessionsEffect } from '../data/Effect.type.js';
import type { Session } from '../data/Session.type.js';
import { sessionExpiresAt } from '../shared/session.js';

export type AuthenticateFct = (
  /** The session whose token hash matches the bearer token, if any. */
  session: Session | undefined,
  now: Date,
) => Decision<SessionsEffect, { session: Session }, 'unauthenticated'>;

/**
 * Lets a request through if its session is still valid, and records the use: the expiry
 * slides to 7 days after now, but never beyond 30 days after the session was opened.
 */
export const authenticate: AuthenticateFct = (session, now) => {
  if (!session || session.expiresAt <= now) return refuse('unauthenticated');

  const expiresAt = sessionExpiresAt(session.createdAt, now);
  return accept({ session: { ...session, lastUsedAt: now, expiresAt } }, [
    {
      type: 'sessions.session.touch',
      id: session.id,
      lastUsedAt: now,
      expiresAt,
    },
  ]);
};

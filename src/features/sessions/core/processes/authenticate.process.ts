import type { Decision } from '../../../shared/core/data/Decision.type.js';
import { accept, refuse } from '../../../shared/core/data/Decision.type.js';
import type { SessionsEffect } from '../data/Effect.type.js';
import type { Session } from '../data/Session.type.js';

export type AuthenticateFct = (
  /** The session whose token hash matches the bearer token, if any. */
  session: Session | undefined,
  now: Date,
) => Decision<SessionsEffect, { session: Session }, 'unauthenticated'>;

/**
 * Lets a request through if its session is still valid. Lot 6 adds the sliding renewal
 * (an effect pushing `expiresAt` back) and the 30-day cap.
 */
export const authenticate: AuthenticateFct = (session, now) => {
  if (!session || session.expiresAt <= now) return refuse('unauthenticated');
  return accept({ session }, []);
};

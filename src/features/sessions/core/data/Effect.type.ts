import type { Session } from './Session.type.js';

export type SessionsEffect =
  | { type: 'sessions.session.create'; session: Session }
  | { type: 'sessions.session.delete'; id: string }
  /** Signs an account out of every device. */
  | { type: 'sessions.session.deleteAllOfAccount'; accountId: string }
  /** Deletes every session expired at that date. */
  | { type: 'sessions.session.purgeExpired'; expiredAt: Date }
  /** Records a use: pushes the expiry back. */
  | {
      type: 'sessions.session.touch';
      id: string;
      lastUsedAt: Date;
      expiresAt: Date;
    };

import type { Session } from './Session.type.js';

export type SessionsEffect =
  | { type: 'sessions.session.create'; session: Session }
  | { type: 'sessions.session.delete'; id: string }
  /** Records a use: pushes the expiry back. */
  | {
      type: 'sessions.session.touch';
      id: string;
      lastUsedAt: Date;
      expiresAt: Date;
    };

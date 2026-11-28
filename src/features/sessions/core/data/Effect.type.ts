import type { Session } from './Session.type.js';

export type SessionsEffect = { type: 'sessions.session.create'; session: Session };

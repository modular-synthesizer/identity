import type { Decision } from '../../../shared/core/data/Decision.type.js';
import { accept } from '../../../shared/core/data/Decision.type.js';
import type { SessionsEffect } from '../data/Effect.type.js';

export type SignOutFct = (
  /** The current session, already authenticated. */
  session: { id: string },
) => Decision<SessionsEffect>;

/** Signs out the current device only: its session is deleted, the others stay. */
export const signOut: SignOutFct = (session) =>
  accept(undefined, [{ type: 'sessions.session.delete', id: session.id }]);

import type { Decision } from '../../../shared/core/data/Decision.type.js';
import { accept, refuse } from '../../../shared/core/data/Decision.type.js';
import type { SessionsEffect } from '../data/Effect.type.js';

export type RevokeAllFct = (
  account: { id: string } | undefined,
) => Decision<SessionsEffect, void, 'account-not-found'>;

/**
 * Signs an account out of every device: no refresh token of it works any more. Its access
 * tokens still work until they expire, 5 minutes at most.
 */
export const revokeAll: RevokeAllFct = (account) =>
  account
    ? accept(undefined, [
        { type: 'sessions.session.deleteAllOfAccount', accountId: account.id },
      ])
    : refuse('account-not-found');

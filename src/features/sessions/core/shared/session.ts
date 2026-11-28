import type { Session } from '../data/Session.type.js';

const DAY = 24 * 60 * 60_000;

/** A session lasts 7 days without use. Sliding renewal and the 30-day cap come with lot 6. */
export const SESSION_IDLE_TIMEOUT_MS = 7 * DAY;

export type OpenSessionFct = (
  ids: { id: string; tokenHash: string },
  accountId: string,
  now: Date,
) => Session;

export const openSession: OpenSessionFct = (
  { id, tokenHash },
  accountId,
  now,
) => ({
  id,
  accountId,
  tokenHash,
  createdAt: now,
  lastUsedAt: now,
  expiresAt: new Date(now.getTime() + SESSION_IDLE_TIMEOUT_MS),
});

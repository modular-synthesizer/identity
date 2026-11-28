import type { Session } from '../data/Session.type.js';

const DAY = 24 * 60 * 60_000;

/** A session expires after 7 days without use... */
export const SESSION_IDLE_TIMEOUT_MS = 7 * DAY;

/** ...and in any case 30 days after it was opened. */
export const SESSION_MAX_LIFETIME_MS = 30 * DAY;

export type ExpiryFct = (createdAt: Date, lastUsedAt: Date) => Date;

/** 7 days after the last use, capped at 30 days after creation. */
export const sessionExpiresAt: ExpiryFct = (createdAt, lastUsedAt) =>
  new Date(
    Math.min(
      lastUsedAt.getTime() + SESSION_IDLE_TIMEOUT_MS,
      createdAt.getTime() + SESSION_MAX_LIFETIME_MS,
    ),
  );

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
  expiresAt: sessionExpiresAt(now, now),
});

import type { Session } from '../../data/Session.type.js';
import { authenticate } from '../authenticate.process.js';

const DAY = 24 * 60 * 60_000;
const CREATED = new Date('2026-01-01T00:00:00.000Z');
const at = (days: number, extraMs = 0) =>
  new Date(CREATED.getTime() + days * DAY + extraMs);

const aSession = (overrides: Partial<Session> = {}): Session => ({
  id: 'ses-1',
  accountId: 'acc-1',
  tokenHash: 'token-hash',
  createdAt: CREATED,
  lastUsedAt: CREATED,
  expiresAt: at(7),
  ...overrides,
});

describe('authenticate', () => {
  it('accepts a valid session and pushes its expiry 7 days after this use', () => {
    const session = aSession();

    expect(authenticate(session, at(3))).toEqual({
      ok: true,
      value: { session: { ...session, lastUsedAt: at(3), expiresAt: at(10) } },
      effects: [
        {
          type: 'sessions.session.touch',
          id: 'ses-1',
          lastUsedAt: at(3),
          expiresAt: at(10),
        },
      ],
    });
  });

  it('never extends a session beyond 30 days after its creation', () => {
    const session = aSession({ lastUsedAt: at(26), expiresAt: at(30) });

    expect(authenticate(session, at(27))).toMatchObject({
      ok: true,
      effects: [{ type: 'sessions.session.touch', expiresAt: at(30) }],
    });
  });

  it('refuses a session at or after its expiry', () => {
    const session = aSession();

    for (const now of [at(7), at(8)]) {
      expect(authenticate(session, now)).toEqual({
        ok: false,
        error: 'unauthenticated',
        effects: [],
      });
    }
  });

  it('refuses a session at 30 days, however recently it was used', () => {
    const session = aSession({
      lastUsedAt: at(29, DAY - 1),
      expiresAt: at(30),
    });

    expect(authenticate(session, at(30))).toMatchObject({
      ok: false,
      error: 'unauthenticated',
    });
  });

  it('refuses an unknown token', () => {
    expect(authenticate(undefined, at(1))).toEqual({
      ok: false,
      error: 'unauthenticated',
      effects: [],
    });
  });
});

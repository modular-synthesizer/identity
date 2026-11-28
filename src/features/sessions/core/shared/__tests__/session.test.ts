import { openSession, sessionExpiresAt } from '../session.js';

describe('openSession', () => {
  it('opens a session for 7 days, used now', () => {
    const now = new Date('2026-01-01T12:00:00.000Z');

    expect(openSession({ id: 's1', tokenHash: 'h' }, 'a1', now)).toEqual({
      id: 's1',
      accountId: 'a1',
      tokenHash: 'h',
      createdAt: now,
      lastUsedAt: now,
      expiresAt: new Date('2026-01-08T12:00:00.000Z'),
    });
  });
});

describe('sessionExpiresAt', () => {
  const DAY = 24 * 60 * 60_000;
  const created = new Date('2026-01-01T00:00:00.000Z');
  const day = (n: number) => new Date(created.getTime() + n * DAY);

  it('is 7 days after the last use', () => {
    expect(sessionExpiresAt(created, day(10))).toEqual(day(17));
  });

  it('is capped at 30 days after creation', () => {
    expect(sessionExpiresAt(created, day(25))).toEqual(day(30));
  });
});

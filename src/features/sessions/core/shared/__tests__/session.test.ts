import { openSession } from '../session.js';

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

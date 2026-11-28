import { purge } from '../purge.process.js';

describe('purge', () => {
  it('deletes pre-registrations idle for 7 days and sessions that have expired', () => {
    const now = new Date('2026-01-08T03:00:00.000Z');

    expect(purge(now)).toEqual({
      ok: true,
      value: undefined,
      effects: [
        {
          type: 'registrations.preRegistration.purgeIdle',
          lastCodeSentBefore: new Date('2026-01-01T03:00:00.000Z'),
        },
        { type: 'sessions.session.purgeExpired', expiredAt: now },
      ],
    });
  });
});

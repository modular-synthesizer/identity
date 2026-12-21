import { purge } from '../purge.process.js';

describe('purge', () => {
  it('deletes idle pre-registrations, expired password resets and expired sessions', () => {
    const now = new Date('2026-01-08T03:00:00.000Z');

    expect(purge(now)).toEqual({
      ok: true,
      value: undefined,
      effects: [
        {
          type: 'registrations.preRegistration.purgeIdle',
          lastCodeSentBefore: new Date('2026-01-01T03:00:00.000Z'),
        },
        { type: 'passwordResets.reset.purgeExpired', expiredAt: now },
        { type: 'sessions.session.purgeExpired', expiredAt: now },
      ],
    });
  });
});

import { signIn } from '../signIn.process.js';

const NOW = new Date('2026-01-01T12:00:00.000Z');
const secrets = { id: 'ses-1', tokenHash: 'token-hash' };

describe('signIn', () => {
  it('opens a 7-day session when the password matches', () => {
    const session = {
      id: 'ses-1',
      accountId: 'acc-1',
      tokenHash: 'token-hash',
      createdAt: NOW,
      lastUsedAt: NOW,
      expiresAt: new Date('2026-01-08T12:00:00.000Z'),
    };

    expect(signIn({ id: 'acc-1' }, true, secrets, NOW)).toEqual({
      ok: true,
      value: { session },
      effects: [{ type: 'sessions.session.create', session }],
    });
  });

  it('refuses a wrong password', () => {
    expect(signIn({ id: 'acc-1' }, false, secrets, NOW)).toEqual({
      ok: false,
      error: 'invalid-credentials',
      effects: [],
    });
  });

  it('refuses an unknown email with the same error, even if the dummy check passed', () => {
    expect(signIn(undefined, true, secrets, NOW)).toEqual({
      ok: false,
      error: 'invalid-credentials',
      effects: [],
    });
  });
});

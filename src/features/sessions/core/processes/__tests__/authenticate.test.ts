import { authenticate } from '../authenticate.process.js';

const session = {
  id: 'ses-1',
  accountId: 'acc-1',
  tokenHash: 'token-hash',
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  lastUsedAt: new Date('2026-01-01T00:00:00.000Z'),
  expiresAt: new Date('2026-01-08T00:00:00.000Z'),
};

describe('authenticate', () => {
  it('accepts a session that has not expired', () => {
    expect(authenticate(session, new Date('2026-01-07T23:59:59.999Z'))).toEqual(
      {
        ok: true,
        value: { session },
        effects: [],
      },
    );
  });

  it('refuses a session at or after its expiry', () => {
    for (const now of [
      new Date('2026-01-08T00:00:00.000Z'),
      new Date('2026-02-01T00:00:00.000Z'),
    ]) {
      expect(authenticate(session, now)).toEqual({
        ok: false,
        error: 'unauthenticated',
        effects: [],
      });
    }
  });

  it('refuses an unknown token', () => {
    expect(
      authenticate(undefined, new Date('2026-01-02T00:00:00.000Z')),
    ).toEqual({
      ok: false,
      error: 'unauthenticated',
      effects: [],
    });
  });
});

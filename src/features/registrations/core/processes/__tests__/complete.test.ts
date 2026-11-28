import { complete } from '../complete.process.js';
import { aPreRegistration, NOW } from './fixtures.js';

describe('complete', () => {
  const profile = { username: 'Ada_Lovelace', passwordHash: '$argon2id$...' };
  const secrets = {
    accountId: 'acc-1',
    sessionId: 'ses-1',
    sessionTokenHash: 'session-hash',
  };

  it('creates the account, deletes the pre-registration and opens a 7-day session', () => {
    const decision = complete(aPreRegistration(), profile, secrets, NOW);

    const account = {
      id: 'acc-1',
      email: 'ada@example.test',
      username: 'Ada_Lovelace',
      usernameNormalized: 'ada_lovelace',
      passwordHash: '$argon2id$...',
      createdAt: NOW,
      updatedAt: NOW,
    };
    const session = {
      id: 'ses-1',
      accountId: 'acc-1',
      tokenHash: 'session-hash',
      createdAt: NOW,
      lastUsedAt: NOW,
      expiresAt: new Date('2026-01-08T12:00:00.000Z'),
    };
    expect(decision).toEqual({
      ok: true,
      value: { account, session },
      effects: [
        { type: 'accounts.account.create', account },
        { type: 'registrations.preRegistration.delete', id: 'pre-1' },
        { type: 'sessions.session.create', session },
      ],
    });
  });

  it('refuses when no pre-registration matches the token', () => {
    expect(complete(undefined, profile, secrets, NOW)).toEqual({
      ok: false,
      error: 'invalid-completion-token',
      effects: [],
    });
  });
});

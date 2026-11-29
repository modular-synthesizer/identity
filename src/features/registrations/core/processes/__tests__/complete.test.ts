import { complete } from '../complete.process.js';
import { aPreRegistration, NOW } from './fixtures.js';

describe('complete', () => {
  const confirmed = aPreRegistration({
    completionTokenHash: 'completion-hash',
    completionTokenExpiresAt: new Date('2026-01-01T13:00:00.000Z'),
  });
  const profile = { username: 'Ada_Lovelace', passwordHash: '$argon2id$...' };
  const secrets = {
    accountId: 'acc-1',
    sessionId: 'ses-1',
    sessionTokenHash: 'session-hash',
  };
  const free = { usernameTaken: false, defaultRoleIds: [] };

  it('consumes the pre-registration, creates the account and opens a 7-day session', () => {
    const decision = complete(confirmed, free, profile, secrets, NOW);

    const account = {
      id: 'acc-1',
      email: 'ada@example.test',
      username: 'Ada_Lovelace',
      usernameNormalized: 'ada_lovelace',
      passwordHash: '$argon2id$...',
      registrationNoticeSentAt: null,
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
        // First: if another request consumed the token meanwhile, nothing else happens.
        {
          type: 'registrations.preRegistration.consume',
          id: 'pre-1',
          completionTokenHash: 'completion-hash',
        },
        { type: 'accounts.account.create', account },
        { type: 'sessions.session.create', session },
      ],
    });
  });

  it('refuses when no pre-registration matches the token', () => {
    expect(complete(undefined, free, profile, secrets, NOW)).toEqual({
      ok: false,
      error: 'invalid-completion-token',
      effects: [],
    });
  });

  it('refuses a pre-registration whose code was never confirmed', () => {
    expect(
      complete(aPreRegistration(), free, profile, secrets, NOW),
    ).toMatchObject({
      ok: false,
      error: 'invalid-completion-token',
    });
  });

  it('accepts the token until its expiry, refuses it from then on', () => {
    const justBefore = new Date('2026-01-01T12:59:59.999Z');
    const atExpiry = new Date('2026-01-01T13:00:00.000Z');

    expect(complete(confirmed, free, profile, secrets, justBefore).ok).toBe(
      true,
    );
    expect(complete(confirmed, free, profile, secrets, atExpiry)).toEqual({
      ok: false,
      error: 'invalid-completion-token',
      effects: [],
    });
  });

  it('refuses a taken username without consuming the token', () => {
    expect(
      complete(
        confirmed,
        { ...free, usernameTaken: true },
        profile,
        secrets,
        NOW,
      ),
    ).toEqual({
      ok: false,
      error: 'username-taken',
      effects: [],
    });
  });

  it('gives the new account every default role, in the same transaction', () => {
    const decision = complete(
      confirmed,
      { ...free, defaultRoleIds: ['role-1', 'role-2'] },
      profile,
      secrets,
      NOW,
    );

    expect(decision.effects.map(({ type }) => type)).toEqual([
      'registrations.preRegistration.consume',
      'accounts.account.create',
      'authorization.account.assignRole',
      'authorization.account.assignRole',
      'sessions.session.create',
    ]);
    expect(decision.effects).toContainEqual({
      type: 'authorization.account.assignRole',
      accountId: 'acc-1',
      roleId: 'role-2',
      assignedAt: NOW,
    });
  });
});

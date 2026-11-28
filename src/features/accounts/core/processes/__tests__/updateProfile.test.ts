import type { Account } from '../../data/Account.type.js';
import { updateProfile } from '../updateProfile.process.js';

const CREATED = new Date('2026-01-01T00:00:00.000Z');
const NOW = new Date('2026-02-01T00:00:00.000Z');

const account: Account = {
  id: 'acc-1',
  email: 'ada@example.test',
  username: 'Ada',
  usernameNormalized: 'ada',
  passwordHash: '$argon2id$...',
  registrationNoticeSentAt: null,
  createdAt: CREATED,
  updatedAt: CREATED,
};
const free = { usernameTaken: false };

describe('updateProfile', () => {
  it('changes the username, with its normalised form', () => {
    const decision = updateProfile(account, { username: 'Ada_L' }, free, NOW);

    const updated = {
      ...account,
      username: 'Ada_L',
      usernameNormalized: 'ada_l',
      updatedAt: NOW,
    };
    expect(decision).toEqual({
      ok: true,
      value: { account: updated },
      effects: [
        {
          type: 'accounts.account.updateProfile',
          id: 'acc-1',
          profile: { username: 'Ada_L', usernameNormalized: 'ada_l' },
          updatedAt: NOW,
        },
      ],
    });
  });

  it('refuses a username taken by another account', () => {
    expect(
      updateProfile(
        account,
        { username: 'Grace' },
        { usernameTaken: true },
        NOW,
      ),
    ).toEqual({ ok: false, error: 'username-taken', effects: [] });
  });

  it('changes nothing for an empty request', () => {
    expect(updateProfile(account, {}, free, NOW)).toEqual({
      ok: true,
      value: { account },
      effects: [],
    });
  });

  it('changes nothing when the username is the same', () => {
    expect(
      updateProfile(account, { username: 'Ada' }, free, NOW).effects,
    ).toEqual([]);
  });
});

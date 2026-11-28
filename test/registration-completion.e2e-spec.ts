import { isUniqueViolation } from '../src/database/errors.js';
import { accounts } from '../src/features/accounts/shell/db/accounts.table.js';
import { A_PASSWORD, codeSentTo, registerAccount } from './helpers/register.js';
import { createTestApp, type TestApp } from './helpers/test-app.js';

const MINUTE = 60_000;

describe('registration: completion rules', () => {
  let t: TestApp;

  beforeAll(async () => {
    t = await createTestApp();
    await registerAccount(t, {
      email: 'taken@example.test',
      username: 'Taken_Name',
    });
  });

  afterAll(async () => {
    await t.close();
  });

  beforeEach(() => {
    t.mailbox.clear();
  });

  /** Pre-registers and confirms `email`; returns the completion token. */
  async function confirmedToken(email: string): Promise<string> {
    await t.app.inject({
      method: 'POST',
      url: '/registrations',
      payload: { email },
    });
    const confirmation = await t.app.inject({
      method: 'POST',
      url: '/registrations/confirmation',
      payload: { email, code: codeSentTo(t, email) },
    });
    return confirmation.json().completionToken;
  }

  const complete = (token: string, username: string, password = A_PASSWORD) =>
    t.app.inject({
      method: 'POST',
      url: '/registrations/completion',
      headers: { authorization: `Bearer ${token}` },
      payload: { username, password },
    });

  describe('username', () => {
    it('refuses a username already taken, whatever its case', async () => {
      const token = await confirmedToken('clash@example.test');

      const response = await complete(token, 'taken_NAME');

      expect(response.statusCode).toBe(409);
      expect(response.json()).toMatchObject({ code: 'account/username-taken' });
    });

    it('keeps the token usable after a refused completion', async () => {
      const token = await confirmedToken('retry@example.test');

      await complete(token, 'Taken_Name');
      const retry = await complete(token, 'Another_Name');

      expect(retry.statusCode).toBe(201);
    });

    it.each([
      ['too short', 'ab'],
      ['too long', 'a'.repeat(33)],
      ['with a forbidden character', 'ada lovelace'],
    ])('refuses a username %s', async (_, username) => {
      const token = await confirmedToken(
        `format-${username.length}@example.test`,
      );

      const response = await complete(token, username);

      expect(response.statusCode).toBe(400);
      expect(response.json()).toMatchObject({
        code: 'request/invalid',
        errors: [{ path: 'username' }],
      });
    });
  });

  describe('password', () => {
    it('accepts 15 to 128 characters, with no composition rule', async () => {
      const short = await complete(
        await confirmedToken('p15@example.test'),
        'p15',
        'a'.repeat(15),
      );
      const long = await complete(
        await confirmedToken('p128@example.test'),
        'p128',
        'a'.repeat(128),
      );

      expect(short.statusCode).toBe(201);
      expect(long.statusCode).toBe(201);
    });

    it.each([
      ['14', 'a'.repeat(14)],
      ['129', 'a'.repeat(129)],
    ])('refuses %s characters', async (length, password) => {
      const token = await confirmedToken(`p${length}@example.test`);

      const response = await complete(token, `p${length}`, password);

      expect(response.statusCode).toBe(400);
      expect(response.json()).toMatchObject({ errors: [{ path: 'password' }] });
    });
  });

  describe('completion token', () => {
    it('can only be used once', async () => {
      const token = await confirmedToken('once@example.test');

      expect((await complete(token, 'Once')).statusCode).toBe(201);
      const again = await complete(token, 'Twice');

      expect(again.statusCode).toBe(401);
      expect(again.json()).toMatchObject({
        code: 'registration/invalid-completion-token',
      });
    });

    it('works for an hour, not longer', async () => {
      const inTime = await confirmedToken('intime@example.test');
      const late = await confirmedToken('late@example.test');

      t.clock.advance(60 * MINUTE - 1);
      expect((await complete(inTime, 'In_Time')).statusCode).toBe(201);

      t.clock.advance(1);
      const response = await complete(late, 'Too_Late');
      expect(response.statusCode).toBe(401);
      expect(response.json()).toMatchObject({
        code: 'registration/invalid-completion-token',
      });
    });
  });
  describe('concurrency', () => {
    it('lets only one of two simultaneous completions with the same token through', async () => {
      const token = await confirmedToken('race@example.test');

      const responses = await Promise.all([
        complete(token, 'Racer_One'),
        complete(token, 'Racer_Two'),
      ]);

      expect(responses.map((r) => r.statusCode).sort((a, b) => a - b)).toEqual([
        201, 401,
      ]);
    });

    it('recognises the username unique constraint, the safety net of a concurrent signup', async () => {
      const now = new Date();
      const row = (id: string, email: string) => ({
        id,
        email,
        username: 'Same',
        usernameNormalized: 'same',
        passwordHash: 'x',
        createdAt: now,
        updatedAt: now,
      });
      await t.db
        .insert(accounts)
        .values(row('00000000-0000-7000-8000-000000000001', 'a@x.test'));

      const error = await t.db
        .insert(accounts)
        .values(row('00000000-0000-7000-8000-000000000002', 'b@x.test'))
        .catch((e: unknown) => e);

      expect(
        isUniqueViolation(error, 'accounts_usernameNormalized_unique'),
      ).toBe(true);
    });
  });
});

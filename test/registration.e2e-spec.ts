import { eq } from 'drizzle-orm';
import { accounts } from '../src/features/accounts/shell/db/accounts.table.js';
import { preRegistrations } from '../src/features/registrations/shell/db/preRegistrations.table.js';
import { sessions } from '../src/features/sessions/shell/db/sessions.table.js';
import { codeSentTo as codeIn } from './helpers/register.js';
import { createTestApp, type TestApp } from './helpers/test-app.js';

describe('registration: happy path', () => {
  let t: TestApp;

  beforeAll(async () => {
    t = await createTestApp();
  });

  afterAll(async () => {
    await t.close();
  });

  beforeEach(() => {
    t.mailbox.clear();
  });

  async function preRegister(email: string) {
    return t.inject({
      method: 'POST',
      url: '/registrations',
      payload: { email },
    });
  }

  const codeSentTo = (email: string) => codeIn(t, email);

  async function confirm(email: string, code: string) {
    return t.inject({
      method: 'POST',
      url: '/registrations/confirmation',
      payload: { email, code },
    });
  }

  async function complete(token: string | undefined, payload: object) {
    return t.inject({
      method: 'POST',
      url: '/registrations/completion',
      headers: token === undefined ? {} : { authorization: `Bearer ${token}` },
      payload,
    });
  }

  it('turns an email into an account and a session, in three steps', async () => {
    // 1. Pre-registration: a code is mailed.
    const preRegistration = await preRegister('Ada@Example.test ');
    expect(preRegistration.statusCode).toBe(204);
    const code = codeSentTo('ada@example.test');

    // 2. Confirmation: the code is traded for a completion token, valid for an hour.
    const confirmation = await confirm('ada@example.test', code);
    expect(confirmation.statusCode).toBe(200);
    const { completionToken, expiresAt } = confirmation.json();
    expect(completionToken).toEqual(expect.any(String));
    expect(expiresAt).toBe('2026-01-01T01:00:00.000Z');

    // 3. Completion: the account is created and the user is signed in.
    const completion = await complete(completionToken, {
      username: 'Ada_Lovelace',
      password: 'correct horse battery staple',
    });
    expect(completion.statusCode).toBe(201);
    const body = completion.json();
    expect(body).toEqual({
      refreshToken: expect.any(String),
      refreshExpiresAt: '2026-01-08T00:00:00.000Z',
      accessToken: expect.any(String),
      accessExpiresAt: '2026-01-01T00:05:00.000Z',
      account: {
        id: expect.stringMatching(/^[0-9a-f-]{36}$/),
        email: 'ada@example.test',
        username: 'Ada_Lovelace',
        createdAt: '2026-01-01T00:00:00.000Z',
      },
    });

    // The pre-registration is gone, the password and the session token are only stored hashed.
    expect(await t.db.select().from(preRegistrations)).toEqual([]);
    const [account] = await t.db
      .select()
      .from(accounts)
      .where(eq(accounts.id, body.account.id));
    expect(account.passwordHash).toMatch(
      /^\$argon2id\$v=19\$m=19456,t=2,p=1\$/,
    );
    const [session] = await t.db
      .select()
      .from(sessions)
      .where(eq(sessions.accountId, account.id));
    expect(session.tokenHash).not.toBe(body.refreshToken);
  });

  it('accepts the code typed in lower case and without the dash', async () => {
    await preRegister('grace@example.test');
    const code = codeSentTo('grace@example.test');

    const confirmation = await confirm(
      'grace@example.test',
      code.replace('-', '').toLowerCase(),
    );

    expect(confirmation.statusCode).toBe(200);
  });

  it('refuses a wrong code', async () => {
    await preRegister('alan@example.test');
    const code = codeSentTo('alan@example.test');
    const wrong = code.startsWith('0')
      ? `1${code.slice(1)}`
      : `0${code.slice(1)}`;

    const confirmation = await confirm('alan@example.test', wrong);

    expect(confirmation.statusCode).toBe(400);
    expect(confirmation.json()).toMatchObject({
      code: 'registration/invalid-code',
    });
  });

  it('refuses a code for an email that never pre-registered, with the same error', async () => {
    const confirmation = await confirm('nobody@example.test', 'ABCD-1234');

    expect(confirmation.statusCode).toBe(400);
    expect(confirmation.json()).toMatchObject({
      code: 'registration/invalid-code',
    });
  });

  it('refuses a completion without a valid completion token', async () => {
    const payload = {
      username: 'someone',
      password: 'correct horse battery staple',
    };

    const withoutToken = await complete(undefined, payload);
    const withWrongToken = await complete('not-a-real-token', payload);

    for (const response of [withoutToken, withWrongToken]) {
      expect(response.statusCode).toBe(401);
      expect(response.json()).toMatchObject({
        code: 'registration/invalid-completion-token',
      });
    }
  });

  it('validates the request bodies', async () => {
    const badEmail = await preRegister('not-an-email');
    expect(badEmail.statusCode).toBe(400);
    expect(badEmail.json()).toMatchObject({
      code: 'request/invalid',
      errors: [{ path: 'email' }],
    });
    t.mailbox.assertNotSent();
  });

  it('documents the three routes in the OpenAPI document', async () => {
    const document = (
      await t.inject({ method: 'GET', url: '/docs-json' })
    ).json();

    expect(Object.keys(document.paths)).toEqual(
      expect.arrayContaining([
        '/registrations',
        '/registrations/confirmation',
        '/registrations/completion',
      ]),
    );
    const completion = document.paths['/registrations/completion'].post;
    expect(JSON.stringify(completion.requestBody)).toContain('"username"');
    expect(JSON.stringify(completion.responses['201'])).toContain(
      '#/components/schemas/Completion',
    );
    expect(document.components.schemas.Completion.properties).toHaveProperty(
      'account',
    );
  });
});

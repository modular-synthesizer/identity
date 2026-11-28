import { A_PASSWORD, registerAccount } from './helpers/register.js';
import { createTestApp, type TestApp } from './helpers/test-app.js';

const SEVEN_DAYS = 7 * 24 * 60 * 60_000;

describe('sessions: sign-in, sign-out and current account', () => {
  let t: TestApp;

  beforeAll(async () => {
    t = await createTestApp();
    await registerAccount(t, {
      email: 'ada@example.test',
      username: 'Ada_Lovelace',
    });
  });

  afterAll(async () => {
    await t.close();
  });

  const signIn = (email: string, password: string) =>
    t.app.inject({
      method: 'POST',
      url: '/sessions',
      payload: { email, password },
    });

  const me = (token?: string) =>
    t.app.inject({
      method: 'GET',
      url: '/accounts/me',
      headers: token === undefined ? {} : { authorization: `Bearer ${token}` },
    });

  const signOut = (token: string) =>
    t.app.inject({
      method: 'DELETE',
      url: '/sessions/current',
      headers: { authorization: `Bearer ${token}` },
    });

  describe('POST /sessions', () => {
    it('opens a 7-day session for the right email and password', async () => {
      const response = await signIn('ada@example.test', A_PASSWORD);

      expect(response.statusCode).toBe(201);
      expect(response.json()).toEqual({
        token: expect.any(String),
        expiresAt: new Date(t.clock.now().getTime() + SEVEN_DAYS).toISOString(),
      });
    });

    it('ignores the case and surrounding spaces of the email', async () => {
      const response = await signIn('  ADA@example.test ', A_PASSWORD);

      expect(response.statusCode).toBe(201);
    });

    it('answers a wrong password and an unknown email identically', async () => {
      const wrongPassword = await signIn(
        'ada@example.test',
        'not the right password at all',
      );
      const unknownEmail = await signIn('nobody@example.test', A_PASSWORD);

      for (const response of [wrongPassword, unknownEmail]) {
        expect(response.statusCode).toBe(401);
      }
      expect(unknownEmail.json()).toEqual(wrongPassword.json());
      expect(wrongPassword.json()).toMatchObject({
        code: 'session/invalid-credentials',
      });
    });

    it('validates the body', async () => {
      const response = await t.app.inject({
        method: 'POST',
        url: '/sessions',
        payload: { email: 'ada@example.test' },
      });

      expect(response.statusCode).toBe(400);
      expect(response.json()).toMatchObject({
        code: 'request/invalid',
        errors: [{ path: 'password' }],
      });
    });
  });

  describe('GET /accounts/me', () => {
    it('returns the account of the session', async () => {
      const { token } = (await signIn('ada@example.test', A_PASSWORD)).json();

      const response = await me(token);

      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({
        id: expect.any(String),
        email: 'ada@example.test',
        username: 'Ada_Lovelace',
        createdAt: expect.any(String),
      });
    });

    it('accepts the session opened by the registration itself', async () => {
      const { token } = await registerAccount(t, {
        email: 'grace@example.test',
        username: 'grace',
      });

      expect((await me(token)).json()).toMatchObject({
        email: 'grace@example.test',
      });
    });

    it('refuses a missing or unknown token', async () => {
      for (const response of [await me(), await me('not-a-real-token')]) {
        expect(response.statusCode).toBe(401);
        expect(response.json()).toMatchObject({
          code: 'session/unauthenticated',
        });
      }
    });

    it('refuses an expired session', async () => {
      const { token } = (await signIn('ada@example.test', A_PASSWORD)).json();

      t.clock.advance(SEVEN_DAYS + 1);
      const response = await me(token);

      expect(response.statusCode).toBe(401);
      expect(response.json()).toMatchObject({
        code: 'session/unauthenticated',
      });
    });
  });

  describe('DELETE /sessions/current', () => {
    it('revokes the token immediately', async () => {
      const { token } = (await signIn('ada@example.test', A_PASSWORD)).json();

      expect((await signOut(token)).statusCode).toBe(204);

      expect((await me(token)).statusCode).toBe(401);
      expect((await signOut(token)).statusCode).toBe(401);
    });

    it('signs out only the current device', async () => {
      const laptop = (await signIn('ada@example.test', A_PASSWORD)).json()
        .token;
      const phone = (await signIn('ada@example.test', A_PASSWORD)).json().token;

      await signOut(laptop);

      expect((await me(phone)).statusCode).toBe(200);
    });
  });

  it('documents the routes in the OpenAPI document', async () => {
    const document = (
      await t.app.inject({ method: 'GET', url: '/docs-json' })
    ).json();

    expect(Object.keys(document.paths)).toEqual(
      expect.arrayContaining([
        '/sessions',
        '/sessions/current',
        '/accounts/me',
      ]),
    );
    expect(
      JSON.stringify(document.paths['/accounts/me'].get.responses['200']),
    ).toContain('"username"');
  });
});

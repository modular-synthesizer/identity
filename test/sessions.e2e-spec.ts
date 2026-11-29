import { createLocalJWKSet, decodeProtectedHeader, jwtVerify } from 'jose';
import { A_PASSWORD, registerAccount } from './helpers/register.js';
import { createTestApp, type TestApp } from './helpers/test-app.js';

const SEVEN_DAYS = 7 * 24 * 60 * 60_000;
const FIVE_MINUTES = 5 * 60_000;

describe('sessions: sign-in, tokens, renewal and sign-out', () => {
  let t: TestApp;
  let adaId: string;

  beforeAll(async () => {
    t = await createTestApp();
    ({
      account: { id: adaId },
    } = await registerAccount(t, {
      email: 'ada@example.test',
      username: 'Ada_Lovelace',
    }));
  });

  afterAll(async () => {
    await t.close();
  });

  const signIn = (email: string, password: string) =>
    t.inject({
      method: 'POST',
      url: '/sessions',
      payload: { email, password },
    });

  const adaSignsIn = async (): Promise<{
    accessToken: string;
    refreshToken: string;
  }> => (await signIn('ada@example.test', A_PASSWORD)).json();

  const bearer = (token?: string) =>
    token === undefined ? {} : { authorization: `Bearer ${token}` };

  const me = (token?: string) =>
    t.inject({ method: 'GET', url: '/accounts/me', headers: bearer(token) });

  const renew = (token?: string) =>
    t.inject({
      method: 'POST',
      url: '/sessions/current/token',
      headers: bearer(token),
    });

  const signOut = (token?: string) =>
    t.inject({
      method: 'DELETE',
      url: '/sessions/current',
      headers: bearer(token),
    });

  describe('POST /sessions', () => {
    it('returns a 7-day refresh token and a 5-minute access token', async () => {
      const response = await signIn('ada@example.test', A_PASSWORD);

      expect(response.statusCode).toBe(201);
      const now = t.clock.now().getTime();
      expect(response.json()).toEqual({
        refreshToken: expect.any(String),
        refreshExpiresAt: new Date(now + SEVEN_DAYS).toISOString(),
        accessToken: expect.any(String),
        accessExpiresAt: new Date(now + FIVE_MINUTES).toISOString(),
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
      const response = await t.inject({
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

  describe('access token', () => {
    it('is a JWT any service can verify with the published keys', async () => {
      const { accessToken } = await adaSignsIn();
      const jwksResponse = await t.inject({
        method: 'GET',
        url: '/.well-known/jwks.json',
      });

      expect(jwksResponse.statusCode).toBe(200);
      expect(jwksResponse.headers['cache-control']).toBe('public, max-age=300');
      const { payload, protectedHeader } = await jwtVerify(
        accessToken,
        createLocalJWKSet(jwksResponse.json()),
        {
          algorithms: ['EdDSA'],
          issuer: 'http://localhost:3000',
          audience: 'synple',
          currentDate: t.clock.now(),
        },
      );
      expect(protectedHeader).toEqual({
        alg: 'EdDSA',
        typ: 'at+jwt',
        kid: jwksResponse.json().keys[0].kid,
      });
      const iat = Math.floor(t.clock.now().getTime() / 1000);
      expect(payload).toEqual({
        iss: 'http://localhost:3000',
        aud: 'synple',
        sub: adaId,
        username: 'Ada_Lovelace',
        sid: expect.stringMatching(/^[0-9a-f-]{36}$/),
        jti: expect.stringMatching(/^[0-9a-f-]{36}$/),
        permissions: [],
        iat,
        exp: iat + 300,
      });
    });

    it('carries the username as it is at issue time', async () => {
      const grace = await registerAccount(t, {
        email: 'renamed@example.test',
        username: 'Grace',
      });
      await t.inject({
        method: 'PATCH',
        url: '/accounts/me',
        headers: bearer(grace.accessToken),
        payload: { username: 'Grace_Hopper' },
      });

      const { accessToken } = (await renew(grace.refreshToken)).json();

      const username = (token: string) =>
        JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString())
          .username;
      expect(username(grace.accessToken)).toBe('Grace');
      expect(username(accessToken)).toBe('Grace_Hopper');
    });

    it('publishes only public keys', async () => {
      const { keys } = (
        await t.inject({ method: 'GET', url: '/.well-known/jwks.json' })
      ).json();

      expect(keys).toEqual([
        {
          kty: 'OKP',
          crv: 'Ed25519',
          x: expect.any(String),
          kid: expect.any(String),
          alg: 'EdDSA',
          use: 'sig',
        },
      ]);
    });

    it('opens GET /accounts/me', async () => {
      const response = await me((await adaSignsIn()).accessToken);

      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({
        id: adaId,
        email: 'ada@example.test',
        username: 'Ada_Lovelace',
        createdAt: expect.any(String),
        roles: [],
        permissions: [],
      });
    });

    it('is also handed out by the registration', async () => {
      const { accessToken } = await registerAccount(t, {
        email: 'grace@example.test',
        username: 'grace',
      });

      expect((await me(accessToken)).json()).toMatchObject({
        email: 'grace@example.test',
      });
    });

    it('expires after 5 minutes', async () => {
      const { accessToken } = await adaSignsIn();

      t.clock.advance(FIVE_MINUTES - 1000);
      expect((await me(accessToken)).statusCode).toBe(200);
      t.clock.advance(1000);

      const response = await me(accessToken);
      expect(response.statusCode).toBe(401);
      expect(response.json()).toMatchObject({
        code: 'session/unauthenticated',
      });
    });

    it('refuses a missing, malformed or tampered token', async () => {
      const { accessToken } = await adaSignsIn();
      const [header, payload, signature] = accessToken.split('.');
      const tampered = [
        header,
        Buffer.from(
          JSON.stringify({
            ...JSON.parse(Buffer.from(payload, 'base64url').toString()),
            permissions: ['roles:manage'],
          }),
        ).toString('base64url'),
        signature,
      ].join('.');

      for (const token of [undefined, 'not-a-jwt', tampered]) {
        const response = await me(token);
        expect(response.statusCode).toBe(401);
        expect(response.json()).toMatchObject({
          code: 'session/unauthenticated',
        });
      }
    });

    it('is refused by the renewal route', async () => {
      const { accessToken } = await adaSignsIn();

      expect((await renew(accessToken)).statusCode).toBe(401);
    });
  });

  describe('refresh token', () => {
    it('is accepted by the renewal route only', async () => {
      const { refreshToken } = await adaSignsIn();

      expect((await me(refreshToken)).statusCode).toBe(401);
      expect((await signOut(refreshToken)).statusCode).toBe(401);
      expect((await renew(refreshToken)).statusCode).toBe(200);
    });
  });

  describe('POST /sessions/current/token', () => {
    it('returns a new access token for the same session', async () => {
      const first = await adaSignsIn();
      t.clock.advance(FIVE_MINUTES);

      const response = await renew(first.refreshToken);

      expect(response.statusCode).toBe(200);
      const body = response.json();
      expect(body).toEqual({
        accessToken: expect.any(String),
        accessExpiresAt: new Date(
          t.clock.now().getTime() + FIVE_MINUTES,
        ).toISOString(),
      });
      expect(decodeProtectedHeader(body.accessToken).typ).toBe('at+jwt');
      expect((await me(body.accessToken)).statusCode).toBe(200);
      const sid = (token: string) =>
        JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString())
          .sid;
      expect(sid(body.accessToken)).toBe(sid(first.accessToken));
    });

    it('refuses a missing or unknown refresh token', async () => {
      for (const response of [await renew(), await renew('not-a-real-token')]) {
        expect(response.statusCode).toBe(401);
        expect(response.json()).toMatchObject({
          code: 'session/unauthenticated',
        });
      }
    });

    it('refuses an expired session', async () => {
      const { refreshToken } = await adaSignsIn();

      t.clock.advance(SEVEN_DAYS + 1);

      expect((await renew(refreshToken)).statusCode).toBe(401);
    });
  });

  describe('DELETE /sessions/current', () => {
    it('deletes the session of the access token: its refresh token stops working', async () => {
      const { accessToken, refreshToken } = await adaSignsIn();

      expect((await signOut(accessToken)).statusCode).toBe(204);

      expect((await renew(refreshToken)).statusCode).toBe(401);
    });

    it('signs out only the current device', async () => {
      const laptop = await adaSignsIn();
      const phone = await adaSignsIn();

      await signOut(laptop.accessToken);

      expect((await renew(phone.refreshToken)).statusCode).toBe(200);
    });
  });

  it('documents the routes in the OpenAPI document', async () => {
    const document = (
      await t.inject({ method: 'GET', url: '/docs-json' })
    ).json();

    expect(Object.keys(document.paths)).toEqual(
      expect.arrayContaining([
        '/sessions',
        '/sessions/current',
        '/sessions/current/token',
        '/accounts/me',
        '/.well-known/jwks.json',
      ]),
    );
  });
});

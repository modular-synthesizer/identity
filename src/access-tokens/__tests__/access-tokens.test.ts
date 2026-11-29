import type { ConfigService } from '@nestjs/config';
import { generateKeyPair, importJWK, SignJWT } from 'jose';
import type { Clock } from '../../clock/clock.js';
import type { Ed25519PrivateJwk, Env } from '../../config/env.js';
import type { AccessClaims } from '../../features/sessions/core/shared/accessToken.js';
import { AccessTokens } from '../access-tokens.js';
import { generateSigningJwk } from '../signing-keys.js';

const NOW = new Date('2026-01-01T00:00:00Z');
const IAT = NOW.getTime() / 1000;

const claims: AccessClaims = {
  sub: 'account-1',
  username: 'Ada',
  sid: 'session-1',
  jti: 'token-1',
  permissions: ['trips:read'],
  iat: IAT,
  exp: IAT + 300,
};

async function accessTokens(
  env: Partial<Env> = {},
  now: Date = NOW,
): Promise<AccessTokens> {
  const values: Partial<Env> = { PORT: 3000, JWT_AUDIENCE: 'synple', ...env };
  const config = {
    get: (key: keyof Env) => values[key],
  } as unknown as ConfigService<Env, true>;
  const clock = { now: () => now } as Clock;
  const tokens = new AccessTokens(config, clock);
  await tokens.onModuleInit();
  return tokens;
}

describe('AccessTokens', () => {
  let key: Ed25519PrivateJwk;

  beforeAll(async () => {
    key = await generateSigningJwk();
  });

  it('verifies the tokens it signs', async () => {
    const tokens = await accessTokens({ JWT_SIGNING_KEY: key });

    expect(await tokens.verify(await tokens.sign(claims))).toEqual({
      accountId: 'account-1',
      sessionId: 'session-1',
      permissions: ['trips:read'],
    });
  });

  it('refuses a token signed with another key', async () => {
    const other = await accessTokens();
    const tokens = await accessTokens({ JWT_SIGNING_KEY: key });

    expect(await tokens.verify(await other.sign(claims))).toBeUndefined();
  });

  it('accepts a token signed with the previous key during a rotation', async () => {
    const previous = await accessTokens({ JWT_SIGNING_KEY: key });
    const { d: _, ...previousPublic } = key;
    const current = await accessTokens({
      JWT_PREVIOUS_PUBLIC_KEY: previousPublic,
    });

    expect(await current.verify(await previous.sign(claims))).toBeDefined();
    expect(current.jwks().keys.map(({ kid }) => kid)[1]).toBe(key.kid);
  });

  it('refuses a token of another issuer or audience', async () => {
    const tokens = await accessTokens({ JWT_SIGNING_KEY: key });
    const preview = await accessTokens({
      JWT_SIGNING_KEY: key,
      JWT_ISSUER: 'https://preview.example.test',
    });
    const otherAudience = await accessTokens({
      JWT_SIGNING_KEY: key,
      JWT_AUDIENCE: 'other',
    });

    expect(await tokens.verify(await preview.sign(claims))).toBeUndefined();
    expect(
      await tokens.verify(await otherAudience.sign(claims)),
    ).toBeUndefined();
  });

  it('refuses an expired token', async () => {
    const tokens = await accessTokens(
      { JWT_SIGNING_KEY: key },
      new Date((IAT + 300) * 1000),
    );

    expect(await tokens.verify(await tokens.sign(claims))).toBeUndefined();
  });

  /** A JWT like ours, whose header and payload the test chooses. */
  const forged = (
    header: { alg: string; typ: string },
    payload: Record<string, unknown> = { sid: 'session-1', permissions: [] },
  ) =>
    new SignJWT(payload)
      .setProtectedHeader({ ...header, kid: key.kid })
      .setIssuer('http://localhost:3000')
      .setAudience('synple')
      .setSubject('account-1')
      .setJti('token-1')
      .setIssuedAt(IAT)
      .setExpirationTime(IAT + 300);

  it('refuses a JWT that is not an access token', async () => {
    const tokens = await accessTokens({ JWT_SIGNING_KEY: key });
    const token = await forged({ alg: 'EdDSA', typ: 'JWT' }).sign(
      await importJWK({ ...key }, 'EdDSA'),
    );

    expect(await tokens.verify(token)).toBeUndefined();
  });

  it('refuses another algorithm', async () => {
    const tokens = await accessTokens({ JWT_SIGNING_KEY: key });
    const { privateKey } = await generateKeyPair('ES256');
    const token = await forged({ alg: 'ES256', typ: 'at+jwt' }).sign(
      privateKey,
    );

    expect(await tokens.verify(token)).toBeUndefined();
  });

  it('refuses an access token without its permissions', async () => {
    const tokens = await accessTokens({ JWT_SIGNING_KEY: key });
    const token = await forged(
      { alg: 'EdDSA', typ: 'at+jwt' },
      { sid: 'session-1' },
    ).sign(await importJWK({ ...key }, 'EdDSA'));

    expect(await tokens.verify(token)).toBeUndefined();
  });

  it('publishes the public key only', async () => {
    const tokens = await accessTokens({ JWT_SIGNING_KEY: key });

    expect(tokens.jwks()).toEqual({
      keys: [
        {
          kty: 'OKP',
          crv: 'Ed25519',
          x: key.x,
          kid: key.kid,
          alg: 'EdDSA',
          use: 'sig',
        },
      ],
    });
  });
});

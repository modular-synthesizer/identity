import { jwtIssuer, validateEnv } from '../env.js';

const valid = {
  DATABASE_URL: 'postgres://user:pass@localhost:5432/identity',
  SMTP_URL: 'smtps://user%40example.com:pass@mail.gandi.net:465',
  MAIL_FROM: 'Synple <no-reply@example.com>',
};

describe('validateEnv', () => {
  it('applies defaults', () => {
    const env = validateEnv(valid);

    expect(env.PORT).toBe(3000);
    expect(env.CORS_ORIGINS).toEqual([]);
    expect(env.CRON_SECRET).toBeUndefined();
  });

  it('splits and trims the CORS origins', () => {
    const env = validateEnv({
      ...valid,
      CORS_ORIGINS: 'http://a.test, https://b.test ,',
    });

    expect(env.CORS_ORIGINS).toEqual(['http://a.test', 'https://b.test']);
  });

  it('treats an empty CRON_SECRET as unset', () => {
    expect(
      validateEnv({ ...valid, CRON_SECRET: '' }).CRON_SECRET,
    ).toBeUndefined();
  });

  it('refuses a CRON_SECRET shorter than 32 characters', () => {
    expect(() => validateEnv({ ...valid, CRON_SECRET: 'short' })).toThrow(
      /CRON_SECRET/,
    );
  });

  it('refuses a non-Postgres database URL', () => {
    expect(() =>
      validateEnv({ ...valid, DATABASE_URL: 'mysql://localhost/x' }),
    ).toThrow(/DATABASE_URL/);
  });

  it('lists every missing variable', () => {
    expect(() => validateEnv({})).toThrow(
      /DATABASE_URL[\s\S]*SMTP_URL[\s\S]*MAIL_FROM/,
    );
  });

  describe('access token settings', () => {
    const privateJwk = {
      kty: 'OKP',
      crv: 'Ed25519',
      kid: 'key-1',
      x: 'public-part',
      d: 'private-part',
    };

    it('parses the signing key from JSON', () => {
      expect(
        validateEnv({ ...valid, JWT_SIGNING_KEY: JSON.stringify(privateJwk) })
          .JWT_SIGNING_KEY,
      ).toMatchObject(privateJwk);
    });

    it('refuses a signing key that is not a private Ed25519 JWK', () => {
      for (const key of [
        'not json',
        JSON.stringify({ ...privateJwk, crv: 'P-256' }),
        JSON.stringify({ ...privateJwk, d: undefined }),
        JSON.stringify({ ...privateJwk, kid: undefined }),
      ]) {
        expect(() => validateEnv({ ...valid, JWT_SIGNING_KEY: key })).toThrow(
          /JWT_SIGNING_KEY/,
        );
      }
    });

    it('refuses a private key as the previous public key', () => {
      expect(() =>
        validateEnv({
          ...valid,
          JWT_PREVIOUS_PUBLIC_KEY: JSON.stringify(privateJwk),
        }),
      ).toThrow(/JWT_PREVIOUS_PUBLIC_KEY/);
    });

    it('requires a signing key on Vercel, and an issuer in production', () => {
      expect(() => validateEnv({ ...valid, VERCEL_ENV: 'preview' })).toThrow(
        /JWT_SIGNING_KEY/,
      );
      expect(() =>
        validateEnv({
          ...valid,
          VERCEL_ENV: 'production',
          JWT_SIGNING_KEY: JSON.stringify(privateJwk),
        }),
      ).toThrow(/JWT_ISSUER/);
    });

    it('defaults the audience to "synple"', () => {
      expect(validateEnv(valid).JWT_AUDIENCE).toBe('synple');
    });

    it('derives the issuer when it is not set', () => {
      expect(jwtIssuer({ PORT: 3000 })).toBe('http://localhost:3000');
      expect(
        jwtIssuer({ PORT: 3000, VERCEL_URL: 'identity-abc.vercel.app' }),
      ).toBe('https://identity-abc.vercel.app');
      expect(
        jwtIssuer({ PORT: 3000, JWT_ISSUER: 'https://auth.example.test/' }),
      ).toBe('https://auth.example.test');
    });
  });
});

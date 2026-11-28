import { validateEnv } from '../env.js';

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
});

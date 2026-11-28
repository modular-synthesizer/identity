/**
 * Environment of the e2e tests, set by `vitest.config.e2e.ts` before any module loads:
 * `ConfigModule.forRoot()` validates the environment as soon as `AppModule` is imported.
 */
export const TEST_CRON_SECRET = 'test-cron-secret-0123456789abcdef0123456789';

export const TEST_ENV = {
  // Never connected to: the database provider is replaced by an in-memory PGlite.
  DATABASE_URL: 'postgres://unused:unused@localhost:5432/unused',
  // Never connected to: the mail transport is replaced by an in-memory mailbox.
  SMTP_URL: 'smtp://localhost:1025',
  MAIL_FROM: 'Synple <no-reply@example.test>',
  CORS_ORIGINS: 'http://front.example.test',
  CRON_SECRET: TEST_CRON_SECRET,
};

import { passwordResets } from '../src/features/password-resets/shell/db/passwordResets.table.js';
import { preRegistrations } from '../src/features/registrations/shell/db/preRegistrations.table.js';
import { sessions } from '../src/features/sessions/shell/db/sessions.table.js';
import { A_PASSWORD, registerAccount } from './helpers/register.js';
import {
  createTestApp,
  TEST_CRON_SECRET,
  type TestApp,
} from './helpers/test-app.js';

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

describe('maintenance: nightly purge', () => {
  let t: TestApp;

  beforeAll(async () => {
    t = await createTestApp();
  });

  afterAll(async () => {
    await t.close();
  });

  const purge = (authorization?: string) =>
    t.inject({
      method: 'GET',
      url: '/internal/purge',
      headers: authorization === undefined ? {} : { authorization },
    });

  it('refuses a call without the cron secret', async () => {
    expect((await purge()).statusCode).toBe(401);
    expect((await purge('Bearer wrong')).statusCode).toBe(401);
  });

  it('deletes idle pre-registrations and expired sessions, and nothing else', async () => {
    // An account with an old session (left to expire) and a fresh one.
    await registerAccount(t, { email: 'ada@example.test', username: 'Ada' });
    await t.inject({
      method: 'POST',
      url: '/registrations',
      payload: { email: 'idle@example.test' },
    });

    t.clock.advance(8 * DAY);
    await t.inject({
      method: 'POST',
      url: '/registrations',
      payload: { email: 'recent@example.test' },
    });
    const fresh = await t.inject({
      method: 'POST',
      url: '/sessions',
      payload: { email: 'ada@example.test', password: A_PASSWORD },
    });

    const response = await purge(`Bearer ${TEST_CRON_SECRET}`);

    expect(response.statusCode).toBe(204);
    const remainingEmails = (await t.db.select().from(preRegistrations)).map(
      (p) => p.email,
    );
    expect(remainingEmails).toEqual(['recent@example.test']);
    const remainingSessions = await t.db.select().from(sessions);
    expect(remainingSessions).toHaveLength(1);
    expect(
      (
        await t.inject({
          method: 'GET',
          url: '/accounts/me',
          headers: { authorization: `Bearer ${fresh.json().accessToken}` },
        })
      ).statusCode,
    ).toBe(200);
  });

  it('deletes the password resets whose code expired, and keeps the others', async () => {
    const expired = await registerAccount(t, {
      email: 'old-reset@example.test',
      username: 'OldReset',
    });
    const fresh = await registerAccount(t, {
      email: 'new-reset@example.test',
      username: 'NewReset',
    });
    const requestReset = (email: string) =>
      t.inject({ method: 'POST', url: '/password-resets', payload: { email } });
    await requestReset('old-reset@example.test');
    t.clock.advance(15 * MINUTE);
    await requestReset('new-reset@example.test');

    expect((await purge(`Bearer ${TEST_CRON_SECRET}`)).statusCode).toBe(204);

    const remaining = (await t.db.select().from(passwordResets)).map(
      (reset) => reset.accountId,
    );
    expect(remaining).toContain(fresh.account.id);
    expect(remaining).not.toContain(expired.account.id);
  });

  it('is not documented in the public API', async () => {
    const document = (
      await t.inject({ method: 'GET', url: '/docs-json' })
    ).json();

    expect(Object.keys(document.paths)).not.toContain('/internal/purge');
  });
});

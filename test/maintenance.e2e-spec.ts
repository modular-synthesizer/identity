import { preRegistrations } from '../src/features/registrations/shell/db/preRegistrations.table.js';
import { sessions } from '../src/features/sessions/shell/db/sessions.table.js';
import { A_PASSWORD, registerAccount } from './helpers/register.js';
import {
  createTestApp,
  TEST_CRON_SECRET,
  type TestApp,
} from './helpers/test-app.js';

const DAY = 24 * 60 * 60_000;

describe('maintenance: nightly purge', () => {
  let t: TestApp;

  beforeAll(async () => {
    t = await createTestApp();
  });

  afterAll(async () => {
    await t.close();
  });

  const purge = (authorization?: string) =>
    t.app.inject({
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
    await t.app.inject({
      method: 'POST',
      url: '/registrations',
      payload: { email: 'idle@example.test' },
    });

    t.clock.advance(8 * DAY);
    await t.app.inject({
      method: 'POST',
      url: '/registrations',
      payload: { email: 'recent@example.test' },
    });
    const fresh = await t.app.inject({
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
        await t.app.inject({
          method: 'GET',
          url: '/accounts/me',
          headers: { authorization: `Bearer ${fresh.json().token}` },
        })
      ).statusCode,
    ).toBe(200);
  });

  it('is not documented in the public API', async () => {
    const document = (
      await t.app.inject({ method: 'GET', url: '/docs-json' })
    ).json();

    expect(Object.keys(document.paths)).not.toContain('/internal/purge');
  });
});

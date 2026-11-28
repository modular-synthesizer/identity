import { A_PASSWORD, registerAccount } from './helpers/register.js';
import { createTestApp, type TestApp } from './helpers/test-app.js';

const DAY = 24 * 60 * 60_000;

describe('sessions: lifecycle', () => {
  let t: TestApp;

  beforeAll(async () => {
    t = await createTestApp();
    await registerAccount(t, { email: 'ada@example.test', username: 'Ada' });
  });

  afterAll(async () => {
    await t.close();
  });

  const signIn = async (): Promise<string> =>
    (
      await t.app.inject({
        method: 'POST',
        url: '/sessions',
        payload: { email: 'ada@example.test', password: A_PASSWORD },
      })
    ).json().token;

  const me = (token: string) =>
    t.app.inject({
      method: 'GET',
      url: '/accounts/me',
      headers: { authorization: `Bearer ${token}` },
    });

  it('stays valid as long as it is used at least once every 7 days', async () => {
    const token = await signIn();

    for (let day = 6; day <= 24; day += 6) {
      t.clock.advance(6 * DAY);
      expect((await me(token)).statusCode).toBe(200);
    }
  });

  it('expires after 7 days without use', async () => {
    const token = await signIn();

    t.clock.advance(6 * DAY);
    expect((await me(token)).statusCode).toBe(200);
    t.clock.advance(7 * DAY);

    expect((await me(token)).statusCode).toBe(401);
  });

  it('expires 30 days after sign-in, even when used every day', async () => {
    const token = await signIn();

    for (let day = 1; day < 30; day++) {
      t.clock.advance(DAY);
      expect((await me(token)).statusCode).toBe(200);
    }
    t.clock.advance(DAY);

    const response = await me(token);
    expect(response.statusCode).toBe(401);
    expect(response.json()).toMatchObject({ code: 'session/unauthenticated' });
  });
});

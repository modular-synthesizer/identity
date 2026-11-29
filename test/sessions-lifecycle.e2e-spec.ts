import { A_PASSWORD, registerAccount } from './helpers/register.js';
import { createTestApp, type TestApp } from './helpers/test-app.js';

const DAY = 24 * 60 * 60_000;

/** The refresh token keeps the v1 session rules: 7 days without use, 30 days at most. */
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
      await t.inject({
        method: 'POST',
        url: '/sessions',
        payload: { email: 'ada@example.test', password: A_PASSWORD },
      })
    ).json().refreshToken;

  const renew = (refreshToken: string) =>
    t.inject({
      method: 'POST',
      url: '/sessions/current/token',
      headers: { authorization: `Bearer ${refreshToken}` },
    });

  it('stays valid as long as it is renewed at least once every 7 days', async () => {
    const token = await signIn();

    for (let day = 6; day <= 24; day += 6) {
      t.clock.advance(6 * DAY);
      expect((await renew(token)).statusCode).toBe(200);
    }
  });

  it('expires after 7 days without use', async () => {
    const token = await signIn();

    t.clock.advance(6 * DAY);
    expect((await renew(token)).statusCode).toBe(200);
    t.clock.advance(7 * DAY);

    expect((await renew(token)).statusCode).toBe(401);
  });

  it('expires 30 days after sign-in, even when renewed every day', async () => {
    const token = await signIn();

    for (let day = 1; day < 30; day++) {
      t.clock.advance(DAY);
      expect((await renew(token)).statusCode).toBe(200);
    }
    t.clock.advance(DAY);

    const response = await renew(token);
    expect(response.statusCode).toBe(401);
    expect(response.json()).toMatchObject({ code: 'session/unauthenticated' });
  });
});

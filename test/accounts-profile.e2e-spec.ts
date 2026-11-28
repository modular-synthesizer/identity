import { A_PASSWORD, registerAccount } from './helpers/register.js';
import { createTestApp, type TestApp } from './helpers/test-app.js';

describe('accounts: profile edit', () => {
  let t: TestApp;
  let token: string;

  beforeAll(async () => {
    t = await createTestApp();
    await registerAccount(t, {
      email: 'grace@example.test',
      username: 'Grace',
    });
    ({ token } = await registerAccount(t, {
      email: 'ada@example.test',
      username: 'Ada',
    }));
  });

  afterAll(async () => {
    await t.close();
  });

  /** `bearer: null` sends no token at all. */
  const patch = (payload: object, bearer: string | null = token) =>
    t.app.inject({
      method: 'PATCH',
      url: '/accounts/me',
      headers: bearer === null ? {} : { authorization: `Bearer ${bearer}` },
      payload,
    });

  const me = async () =>
    (
      await t.app.inject({
        method: 'GET',
        url: '/accounts/me',
        headers: { authorization: `Bearer ${token}` },
      })
    ).json();

  it('changes the username and returns the updated account', async () => {
    const response = await patch({ username: 'Ada_Lovelace' });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      email: 'ada@example.test',
      username: 'Ada_Lovelace',
    });
    expect(await me()).toMatchObject({ username: 'Ada_Lovelace' });
  });

  it('lets the user change only the case of their own username', async () => {
    const response = await patch({ username: 'ADA_LOVELACE' });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({ username: 'ADA_LOVELACE' });
  });

  it('refuses a username taken by someone else, whatever its case', async () => {
    const response = await patch({ username: 'grace' });

    expect(response.statusCode).toBe(409);
    expect(response.json()).toMatchObject({ code: 'account/username-taken' });
  });

  it('applies the same format rules as at registration', async () => {
    const response = await patch({ username: 'no spaces allowed' });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({ errors: [{ path: 'username' }] });
  });

  it.each([
    ['email', { email: 'new@example.test' }],
    ['password', { password: 'a brand new long password' }],
    ['an unknown field', { mastery: 'expert' }],
  ])('refuses to change %s', async (_, payload) => {
    const response = await patch(payload);

    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({ code: 'request/invalid' });
    expect(await me()).toMatchObject({ email: 'ada@example.test' });
  });

  it('accepts an empty change', async () => {
    const before = await me();

    const response = await patch({});

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual(before);
  });

  it('requires a session', async () => {
    const response = await patch({ username: 'Intruder' }, null);

    expect(response.statusCode).toBe(401);
  });

  it('keeps the password unchanged', async () => {
    const signIn = await t.app.inject({
      method: 'POST',
      url: '/sessions',
      payload: { email: 'ada@example.test', password: A_PASSWORD },
    });

    expect(signIn.statusCode).toBe(201);
  });

  it('documents the route', async () => {
    const document = (
      await t.app.inject({ method: 'GET', url: '/docs-json' })
    ).json();

    expect(
      JSON.stringify(document.paths['/accounts/me'].patch.requestBody),
    ).toContain('"username"');
  });
});

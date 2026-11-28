import { codeSentTo } from './helpers/register.js';
import { createTestApp, type TestApp } from './helpers/test-app.js';

const MINUTE = 60_000;

describe('registration: confirmation code rules', () => {
  let t: TestApp;

  beforeAll(async () => {
    t = await createTestApp();
  });

  afterAll(async () => {
    await t.close();
  });

  beforeEach(() => {
    t.mailbox.clear();
  });

  async function preRegister(email: string): Promise<string> {
    await t.app.inject({
      method: 'POST',
      url: '/registrations',
      payload: { email },
    });
    return codeSentTo(t, email);
  }

  const confirm = (email: string, code: string) =>
    t.app.inject({
      method: 'POST',
      url: '/registrations/confirmation',
      payload: { email, code },
    });

  const wrongCodeFor = (code: string) =>
    code.startsWith('0') ? `1${code.slice(1)}` : `0${code.slice(1)}`;

  it('accepts the code until 15 minutes have passed', async () => {
    const code = await preRegister('until@example.test');

    t.clock.advance(15 * MINUTE - 1);

    expect((await confirm('until@example.test', code)).statusCode).toBe(200);
  });

  it('refuses the code once 15 minutes have passed', async () => {
    const code = await preRegister('late@example.test');

    t.clock.advance(15 * MINUTE);
    const response = await confirm('late@example.test', code);

    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({
      code: 'registration/code-expired',
    });
  });

  it('allows 10 attempts, then invalidates the code', async () => {
    const code = await preRegister('typo@example.test');
    const wrong = wrongCodeFor(code);

    for (let attempt = 1; attempt <= 9; attempt++) {
      const response = await confirm('typo@example.test', wrong);
      expect(response.json()).toMatchObject({
        code: 'registration/invalid-code',
      });
    }
    const tenth = await confirm('typo@example.test', wrong);
    expect(tenth.statusCode).toBe(400);
    expect(tenth.json()).toMatchObject({ code: 'registration/code-exhausted' });

    // Even the right code is refused now: a new one must be requested.
    const right = await confirm('typo@example.test', code);
    expect(right.json()).toMatchObject({ code: 'registration/code-exhausted' });
  });

  it('accepts the right code after a few typos', async () => {
    const code = await preRegister('fixed@example.test');

    await confirm('fixed@example.test', wrongCodeFor(code));
    await confirm('fixed@example.test', wrongCodeFor(code));

    expect((await confirm('fixed@example.test', code)).statusCode).toBe(200);
  });

  it('documents the code errors in the OpenAPI document', async () => {
    const document = (
      await t.app.inject({ method: 'GET', url: '/docs-json' })
    ).json();
    const responses = JSON.stringify(
      document.paths['/registrations/confirmation'].post.responses,
    );

    for (const code of ['invalid-code', 'code-expired', 'code-exhausted']) {
      expect(responses).toContain(`registration/${code}`);
    }
  });
});

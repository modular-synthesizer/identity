import { Logger } from '@nestjs/common';
import { MailSmtpError } from '@nestjs/mail';
import { eq } from 'drizzle-orm';
import { passwordResets } from '../src/features/password-resets/shell/db/passwordResets.table.js';
import { A_PASSWORD, codeSentTo, registerAccount } from './helpers/register.js';
import { createTestApp, type TestApp } from './helpers/test-app.js';

const SECOND = 1_000;
const NEW_PASSWORD = 'a brand new passphrase, long enough';

describe('password reset', () => {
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

  const requestReset = (email: string) =>
    t.inject({ method: 'POST', url: '/password-resets', payload: { email } });

  const completeReset = (
    email: string,
    code: string,
    password = NEW_PASSWORD,
  ) =>
    t.inject({
      method: 'POST',
      url: '/password-resets/completion',
      payload: { email, code, password },
    });

  const signIn = (email: string, password: string) =>
    t.inject({
      method: 'POST',
      url: '/sessions',
      payload: { email, password },
    });

  it('mails a code, then sets the new password and signs the user in', async () => {
    await registerAccount(t, { email: 'ada@example.test', username: 'Ada' });
    t.mailbox.clear();

    const request = await requestReset('ada@example.test');
    expect(request.statusCode).toBe(204);
    const code = codeSentTo(t, 'ada@example.test');

    const completion = await completeReset('ada@example.test', code);
    expect(completion.statusCode).toBe(201);
    const tokens = completion.json();
    expect(tokens).toEqual({
      refreshToken: expect.any(String),
      refreshExpiresAt: expect.any(String),
      accessToken: expect.any(String),
      accessExpiresAt: expect.any(String),
    });
    const me = await t.inject({
      method: 'GET',
      url: '/accounts/me',
      headers: { authorization: `Bearer ${tokens.accessToken}` },
    });
    expect(me.json()).toMatchObject({ username: 'Ada' });

    expect((await signIn('ada@example.test', NEW_PASSWORD)).statusCode).toBe(
      201,
    );
    expect((await signIn('ada@example.test', A_PASSWORD)).statusCode).toBe(401);
    expect(
      t.mailbox.assertSent({
        to: 'ada@example.test',
        subject: 'Votre mot de passe Synple a été modifié',
      }),
    ).toBeDefined();
  });

  describe('non-disclosure', () => {
    it('answers 204 to an email without an account, and mails nothing', async () => {
      const response = await requestReset('nobody@example.test');

      expect(response.statusCode).toBe(204);
      expect(response.body).toBe('');
      t.mailbox.assertNotSent();
    });

    it('refuses an unknown email exactly as a wrong code', async () => {
      await registerAccount(t, { email: 'bob@example.test', username: 'Bob' });
      await requestReset('bob@example.test');

      const unknown = await completeReset('nobody@example.test', 'ABCD-EFGH');
      const wrong = await completeReset('bob@example.test', 'ABCD-EFGH');

      expect(unknown.statusCode).toBe(400);
      expect(unknown.json()).toEqual(wrong.json());
      expect(unknown.json()).toMatchObject({
        code: 'password-reset/invalid-code',
      });
    });
  });

  it('closes the sessions opened before the reset', async () => {
    const before = await registerAccount(t, {
      email: 'carol@example.test',
      username: 'Carol',
    });
    await requestReset('carol@example.test');

    await completeReset(
      'carol@example.test',
      codeSentTo(t, 'carol@example.test'),
    );

    const renewal = await t.inject({
      method: 'POST',
      url: '/sessions/current/token',
      headers: { authorization: `Bearer ${before.refreshToken}` },
    });
    expect(renewal.statusCode).toBe(401);
  });

  it('refuses a password out of bounds without costing the code or an attempt', async () => {
    const { account } = await registerAccount(t, {
      email: 'dan@example.test',
      username: 'Dan',
    });
    await requestReset('dan@example.test');
    const code = codeSentTo(t, 'dan@example.test');

    const tooShort = await completeReset('dan@example.test', code, 'short');

    expect(tooShort.statusCode).toBe(400);
    expect(tooShort.json()).toMatchObject({ code: 'request/invalid' });
    const [reset] = await t.db
      .select()
      .from(passwordResets)
      .where(eq(passwordResets.accountId, account.id));
    expect(reset?.codeAttemptsRemaining).toBe(10);
    expect((await completeReset('dan@example.test', code)).statusCode).toBe(
      201,
    );
  });

  describe('a second request', () => {
    it('mails nothing within 60 s, and the first code still works', async () => {
      await registerAccount(t, { email: 'eve@example.test', username: 'Eve' });
      await requestReset('eve@example.test');
      const first = codeSentTo(t, 'eve@example.test');
      t.mailbox.clear();

      t.clock.advance(59 * SECOND);
      expect((await requestReset('eve@example.test')).statusCode).toBe(204);

      t.mailbox.assertNotSent();
      expect((await completeReset('eve@example.test', first)).statusCode).toBe(
        201,
      );
    });

    it('after 60 s, mails a new code that replaces the first one', async () => {
      await registerAccount(t, { email: 'fay@example.test', username: 'Fay' });
      await requestReset('fay@example.test');
      const first = codeSentTo(t, 'fay@example.test');

      t.clock.advance(60 * SECOND);
      await requestReset('fay@example.test');
      const second = codeSentTo(t, 'fay@example.test');

      expect(second).not.toBe(first);
      expect(
        (await completeReset('fay@example.test', first)).json(),
      ).toMatchObject({ code: 'password-reset/invalid-code' });
      expect((await completeReset('fay@example.test', second)).statusCode).toBe(
        201,
      );
    });
  });

  describe('mail failures', () => {
    it('answers 503 when the code cannot be mailed, and saves nothing', async () => {
      const { account } = await registerAccount(t, {
        email: 'gus@example.test',
        username: 'Gus',
      });
      t.mailbox.failNext(
        new MailSmtpError('RCPT TO', { code: 451, text: 'Try again later' }),
      );

      const response = await requestReset('gus@example.test');

      expect(response.statusCode).toBe(503);
      expect(response.json()).toMatchObject({ code: 'mailer/unavailable' });
      expect(
        await t.db
          .select()
          .from(passwordResets)
          .where(eq(passwordResets.accountId, account.id)),
      ).toEqual([]);
    });

    it('keeps the reset when the notice cannot be mailed', async () => {
      await registerAccount(t, { email: 'hal@example.test', username: 'Hal' });
      await requestReset('hal@example.test');
      const code = codeSentTo(t, 'hal@example.test');
      const error = vi
        .spyOn(Logger.prototype, 'error')
        .mockImplementation(() => {});
      t.mailbox.failNext(
        new MailSmtpError('RCPT TO', { code: 451, text: 'Try again later' }),
      );

      const completion = await completeReset('hal@example.test', code);

      expect(completion.statusCode).toBe(201);
      expect((await signIn('hal@example.test', NEW_PASSWORD)).statusCode).toBe(
        201,
      );
      expect(error).toHaveBeenCalledWith(
        expect.stringContaining('notice not sent'),
      );
      error.mockRestore();
    });
  });
});

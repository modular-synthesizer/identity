import { Logger } from '@nestjs/common';
import { MailSmtpError } from '@nestjs/mail';
import { eq } from 'drizzle-orm';
import { preRegistrations } from '../src/features/registrations/shell/db/preRegistrations.table.js';
import { codeSentTo, registerAccount } from './helpers/register.js';
import { createTestApp, type TestApp } from './helpers/test-app.js';

const SECOND = 1_000;

describe('registration: pre-registration rules', () => {
  let t: TestApp;

  beforeAll(async () => {
    t = await createTestApp();
    await registerAccount(t, {
      email: 'member@example.test',
      username: 'Member',
    });
  });

  afterAll(async () => {
    await t.close();
  });

  beforeEach(() => {
    t.mailbox.clear();
  });

  const preRegister = (email: string) =>
    t.app.inject({ method: 'POST', url: '/registrations', payload: { email } });

  const confirm = (email: string, code: string) =>
    t.app.inject({
      method: 'POST',
      url: '/registrations/confirmation',
      payload: { email, code },
    });

  const complete = (token: string, username: string) =>
    t.app.inject({
      method: 'POST',
      url: '/registrations/completion',
      headers: { authorization: `Bearer ${token}` },
      payload: { username, password: 'correct horse battery staple' },
    });

  describe('restarting a registration', () => {
    it('sends a new code and invalidates the previous one', async () => {
      await preRegister('again@example.test');
      const first = codeSentTo(t, 'again@example.test');

      t.clock.advance(60 * SECOND);
      t.mailbox.clear();
      expect((await preRegister('again@example.test')).statusCode).toBe(204);
      const second = codeSentTo(t, 'again@example.test');

      expect(second).not.toBe(first);
      expect((await confirm('again@example.test', first)).statusCode).toBe(400);
      expect((await confirm('again@example.test', second)).statusCode).toBe(
        200,
      );
    });

    it('gives back 10 attempts', async () => {
      await preRegister('attempts@example.test');
      const code = codeSentTo(t, 'attempts@example.test');
      const wrong = code.startsWith('0')
        ? `1${code.slice(1)}`
        : `0${code.slice(1)}`;
      for (let i = 0; i < 10; i++)
        await confirm('attempts@example.test', wrong);

      t.clock.advance(60 * SECOND);
      t.mailbox.clear();
      await preRegister('attempts@example.test');

      const fresh = codeSentTo(t, 'attempts@example.test');
      expect((await confirm('attempts@example.test', fresh)).statusCode).toBe(
        200,
      );
    });

    it('invalidates the completion token of a previous confirmation', async () => {
      const email = 'reconfirmed@example.test';
      await preRegister(email);
      const firstToken = (await confirm(email, codeSentTo(t, email))).json()
        .completionToken;

      t.clock.advance(60 * SECOND);
      t.mailbox.clear();
      await preRegister(email);
      const secondToken = (await confirm(email, codeSentTo(t, email))).json()
        .completionToken;

      expect((await complete(firstToken, 'First_Token')).statusCode).toBe(401);
      expect((await complete(secondToken, 'Second_Token')).statusCode).toBe(
        201,
      );
    });

    it('sends nothing within 60 seconds of the last code, and keeps that code valid', async () => {
      await preRegister('impatient@example.test');
      const code = codeSentTo(t, 'impatient@example.test');

      t.clock.advance(59 * SECOND);
      t.mailbox.clear();
      const response = await preRegister('impatient@example.test');

      expect(response.statusCode).toBe(204);
      t.mailbox.assertNotSent();
      expect((await confirm('impatient@example.test', code)).statusCode).toBe(
        200,
      );
    });
  });

  describe('existing account', () => {
    it('answers 204 as usual, but mails a "you already have an account" notice', async () => {
      const response = await preRegister('Member@Example.test');

      expect(response.statusCode).toBe(204);
      expect(response.body).toBe('');
      const mail = t.mailbox.assertSent({ to: 'member@example.test' });
      expect(mail.text).toContain('déjà un compte');
      expect(mail.text).not.toMatch(/[0-9A-Z]{4}-[0-9A-Z]{4}/);
      expect(
        await t.db
          .select()
          .from(preRegistrations)
          .where(eq(preRegistrations.email, 'member@example.test')),
      ).toEqual([]);
    });

    it('sends that notice at most once every 60 seconds', async () => {
      t.clock.advance(60 * SECOND);
      await preRegister('member@example.test');
      t.mailbox.clear();

      await preRegister('member@example.test');
      t.mailbox.assertNotSent();

      t.clock.advance(60 * SECOND);
      await preRegister('member@example.test');
      t.mailbox.assertSent({ to: 'member@example.test' });
    });
  });

  it('answers exactly the same for a new email, a registration in progress and an account', async () => {
    t.clock.advance(60 * SECOND);
    await preRegister('pending@example.test');
    t.clock.advance(60 * SECOND);

    const responses = await Promise.all(
      [
        'brand-new@example.test',
        'pending@example.test',
        'member@example.test',
      ].map(preRegister),
    );

    for (const response of responses) {
      expect(response.statusCode).toBe(204);
      expect(response.body).toBe('');
    }
  });

  describe('mail failure', () => {
    it('answers 503 and stores nothing', async () => {
      t.mailbox.failNext(
        new MailSmtpError('RCPT TO', { code: 451, text: 'Try again later' }),
      );

      const response = await preRegister('unlucky@example.test');

      expect(response.statusCode).toBe(503);
      expect(response.json()).toMatchObject({ code: 'mailer/unavailable' });
      expect(
        await t.db
          .select()
          .from(preRegistrations)
          .where(eq(preRegistrations.email, 'unlucky@example.test')),
      ).toEqual([]);
    });

    it('logs the failure for operators, with the address masked', async () => {
      const warn = vi.spyOn(Logger.prototype, 'warn');
      t.mailbox.failNext(
        new MailSmtpError('RCPT TO', {
          code: 451,
          text: '<logged@example.test>: greylisted, try again later',
        }),
      );

      await preRegister('logged@example.test');

      const logged = warn.mock.calls.map(([message]) => String(message));
      expect(logged).toEqual([expect.stringContaining('l***@example.test')]);
      expect(logged.join()).not.toContain('logged@');
      warn.mockRestore();
    });

    it('lets the user retry right away, since nothing was sent', async () => {
      t.mailbox.failNext(
        new MailSmtpError('RCPT TO', { code: 451, text: 'Try again later' }),
      );
      await preRegister('retry-now@example.test');

      const retry = await preRegister('retry-now@example.test');

      expect(retry.statusCode).toBe(204);
      codeSentTo(t, 'retry-now@example.test');
    });
  });
});

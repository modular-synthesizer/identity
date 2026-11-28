import { preRegister } from '../preRegister.process.js';
import { aPreRegistration, NOW } from './fixtures.js';

const SECOND = 1_000;
const secrets = { id: 'pre-new', code: 'ABCD1234', codeHash: 'new-code-hash' };
const nobody = { preRegistration: undefined, account: undefined };

describe('preRegister', () => {
  describe('unknown email', () => {
    it('stores a pending registration, with a code valid 15 minutes and 10 attempts', () => {
      const decision = preRegister('ada@example.test', nobody, secrets, NOW);

      expect(decision.effects[0]).toEqual({
        type: 'registrations.preRegistration.create',
        preRegistration: {
          id: 'pre-new',
          email: 'ada@example.test',
          codeHash: 'new-code-hash',
          codeExpiresAt: new Date('2026-01-01T12:15:00.000Z'),
          codeAttemptsRemaining: 10,
          lastCodeSentAt: NOW,
          completionTokenHash: null,
          completionTokenExpiresAt: null,
          createdAt: NOW,
        },
      });
    });

    it('mails the clear code, after storing its hash', () => {
      const decision = preRegister('ada@example.test', nobody, secrets, NOW);

      expect(decision.effects[1]).toEqual({
        type: 'registrations.code.send',
        email: 'ada@example.test',
        code: 'ABCD1234',
        validityMinutes: 15,
      });
    });

    it('normalises the email, both stored and mailed to', () => {
      const decision = preRegister('  Ada@Example.TEST ', nobody, secrets, NOW);

      expect(decision.effects).toEqual([
        expect.objectContaining({
          preRegistration: expect.objectContaining({
            email: 'ada@example.test',
          }),
        }),
        expect.objectContaining({ email: 'ada@example.test' }),
      ]);
    });
  });

  describe('registration already in progress', () => {
    const sentAt = new Date(NOW.getTime() - 60 * SECOND);
    const inProgress = aPreRegistration({
      lastCodeSentAt: sentAt,
      codeAttemptsRemaining: 3,
      completionTokenHash: 'old-completion-hash',
      completionTokenExpiresAt: new Date('2026-01-01T12:30:00.000Z'),
    });

    it('restarts it: new code, attempts reset, previous completion token dropped', () => {
      const decision = preRegister(
        'ada@example.test',
        { preRegistration: inProgress, account: undefined },
        secrets,
        NOW,
      );

      expect(decision.effects).toEqual([
        {
          type: 'registrations.preRegistration.restart',
          id: 'pre-1',
          codeHash: 'new-code-hash',
          codeExpiresAt: new Date('2026-01-01T12:15:00.000Z'),
          codeAttemptsRemaining: 10,
          lastCodeSentAt: NOW,
        },
        {
          type: 'registrations.code.send',
          email: 'ada@example.test',
          code: 'ABCD1234',
          validityMinutes: 15,
        },
      ]);
    });

    it('does nothing within 60 seconds of the last code', () => {
      const recent = aPreRegistration({
        lastCodeSentAt: new Date(NOW.getTime() - 60 * SECOND + 1),
      });

      expect(
        preRegister(
          'ada@example.test',
          { preRegistration: recent, account: undefined },
          secrets,
          NOW,
        ),
      ).toEqual({ ok: true, value: undefined, effects: [] });
    });
  });

  describe('existing account', () => {
    it('mails a "you already have an account" notice instead of a code', () => {
      const account = { id: 'acc-1', registrationNoticeSentAt: null };

      expect(
        preRegister(
          'ada@example.test',
          { preRegistration: undefined, account },
          secrets,
          NOW,
        ),
      ).toEqual({
        ok: true,
        value: undefined,
        effects: [
          {
            type: 'accounts.account.registrationNoticeSent',
            id: 'acc-1',
            at: NOW,
          },
          {
            type: 'registrations.accountExists.send',
            email: 'ada@example.test',
          },
        ],
      });
    });

    it('does nothing within 60 seconds of the last notice', () => {
      const account = {
        id: 'acc-1',
        registrationNoticeSentAt: new Date(NOW.getTime() - 30 * SECOND),
      };

      expect(
        preRegister(
          'ada@example.test',
          { preRegistration: undefined, account },
          secrets,
          NOW,
        ).effects,
      ).toEqual([]);
    });

    it('sends the notice again after 60 seconds', () => {
      const account = {
        id: 'acc-1',
        registrationNoticeSentAt: new Date(NOW.getTime() - 60 * SECOND),
      };

      expect(
        preRegister(
          'ada@example.test',
          { preRegistration: undefined, account },
          secrets,
          NOW,
        ).effects,
      ).toHaveLength(2);
    });
  });
});

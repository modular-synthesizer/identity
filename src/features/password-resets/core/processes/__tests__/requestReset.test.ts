import { requestReset } from '../requestReset.process.js';

const NOW = new Date('2026-01-01T12:00:00.000Z');
const secrets = {
  id: 'reset-new',
  code: 'ABCD1234',
  codeHash: 'new-code-hash',
};

describe('requestReset', () => {
  describe('email without an account', () => {
    it('does nothing and mails nothing', () => {
      const decision = requestReset(
        { account: undefined, reset: undefined },
        secrets,
        NOW,
      );

      expect(decision).toEqual({ ok: true, value: undefined, effects: [] });
    });
  });

  describe('account without a reset in progress', () => {
    const account = { id: 'account-1', email: 'ada@example.test' };

    it('stores a reset with a code valid 15 minutes and 10 attempts, then mails the clear code', () => {
      const decision = requestReset(
        { account, reset: undefined },
        secrets,
        NOW,
      );

      expect(decision.effects).toEqual([
        {
          type: 'passwordResets.reset.save',
          reset: {
            id: 'reset-new',
            accountId: 'account-1',
            codeHash: 'new-code-hash',
            codeExpiresAt: new Date('2026-01-01T12:15:00.000Z'),
            codeAttemptsRemaining: 10,
            lastCodeSentAt: NOW,
            createdAt: NOW,
          },
        },
        {
          type: 'passwordResets.code.send',
          email: 'ada@example.test',
          code: 'ABCD1234',
          validityMinutes: 15,
        },
      ]);
    });
  });

  describe('reset already in progress', () => {
    const account = { id: 'account-1', email: 'ada@example.test' };
    const startedAt = new Date('2026-01-01T11:50:00.000Z');
    const inProgress = {
      id: 'reset-1',
      accountId: 'account-1',
      codeHash: 'old-code-hash',
      codeExpiresAt: new Date('2026-01-01T12:05:00.000Z'),
      codeAttemptsRemaining: 3,
      lastCodeSentAt: new Date('2026-01-01T11:59:00.000Z'),
      createdAt: startedAt,
    };

    it('replaces the code after 60 s: new expiry, attempts reset, same reset', () => {
      const decision = requestReset(
        { account, reset: inProgress },
        secrets,
        NOW,
      );

      expect(decision.effects).toEqual([
        {
          type: 'passwordResets.reset.save',
          reset: {
            id: 'reset-1',
            accountId: 'account-1',
            codeHash: 'new-code-hash',
            codeExpiresAt: new Date('2026-01-01T12:15:00.000Z'),
            codeAttemptsRemaining: 10,
            lastCodeSentAt: NOW,
            createdAt: startedAt,
          },
        },
        expect.objectContaining({
          type: 'passwordResets.code.send',
          code: 'ABCD1234',
        }),
      ]);
    });

    it('does nothing and mails nothing within 60 s of the last code', () => {
      const decision = requestReset(
        {
          account,
          reset: {
            ...inProgress,
            lastCodeSentAt: new Date('2026-01-01T11:59:00.001Z'),
          },
        },
        secrets,
        NOW,
      );

      expect(decision).toEqual({ ok: true, value: undefined, effects: [] });
    });
  });
});

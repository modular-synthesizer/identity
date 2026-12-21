import type { PasswordReset } from '../../data/PasswordReset.type.js';
import { completeReset } from '../completeReset.process.js';

const NOW = new Date('2026-01-01T12:00:00.000Z');
const account = { id: 'account-1', email: 'ada@example.test' };
const secrets = { sessionId: 'session-new', sessionTokenHash: 'token-hash' };

const aReset = (overrides: Partial<PasswordReset> = {}): PasswordReset => ({
  id: 'reset-1',
  accountId: 'account-1',
  codeHash: 'code-hash',
  codeExpiresAt: new Date('2026-01-01T12:10:00.000Z'),
  codeAttemptsRemaining: 10,
  lastCodeSentAt: new Date('2026-01-01T11:55:00.000Z'),
  createdAt: new Date('2026-01-01T11:55:00.000Z'),
  ...overrides,
});

const complete = (
  state: {
    account: typeof account | undefined;
    reset: PasswordReset | undefined;
  },
  codeMatches: boolean,
) => completeReset(state, codeMatches, 'new-password-hash', secrets, NOW);

describe('completeReset', () => {
  describe('refusals', () => {
    it('refuses an email without an account as a wrong code, without effect', () => {
      expect(complete({ account: undefined, reset: undefined }, false)).toEqual(
        {
          ok: false,
          error: 'invalid-code',
          effects: [],
        },
      );
    });

    it('refuses an account without a reset in progress as a wrong code, without effect', () => {
      expect(complete({ account, reset: undefined }, false)).toEqual({
        ok: false,
        error: 'invalid-code',
        effects: [],
      });
    });

    it('refuses an exhausted code, even when it matches', () => {
      const reset = aReset({ codeAttemptsRemaining: 0 });

      expect(complete({ account, reset }, true)).toEqual({
        ok: false,
        error: 'code-exhausted',
        effects: [],
      });
    });

    it('refuses an expired code, even when it matches', () => {
      const reset = aReset({ codeExpiresAt: NOW });

      expect(complete({ account, reset }, true)).toEqual({
        ok: false,
        error: 'code-expired',
        effects: [],
      });
    });

    it('refuses a wrong code and counts the failed attempt', () => {
      expect(complete({ account, reset: aReset() }, false)).toEqual({
        ok: false,
        error: 'invalid-code',
        effects: [{ type: 'passwordResets.code.attemptFailed', id: 'reset-1' }],
      });
    });

    it('reports the code exhausted when the last attempt is wrong', () => {
      const reset = aReset({ codeAttemptsRemaining: 1 });

      expect(complete({ account, reset }, false)).toEqual({
        ok: false,
        error: 'code-exhausted',
        effects: [{ type: 'passwordResets.code.attemptFailed', id: 'reset-1' }],
      });
    });
  });

  describe('success', () => {
    it('replaces the password, signs out everywhere, opens a session and mails a notice', () => {
      const decision = complete({ account, reset: aReset() }, true);

      const session = {
        id: 'session-new',
        accountId: 'account-1',
        tokenHash: 'token-hash',
        createdAt: NOW,
        lastUsedAt: NOW,
        expiresAt: new Date('2026-01-08T12:00:00.000Z'),
      };
      expect(decision).toEqual({
        ok: true,
        value: { session },
        effects: [
          {
            type: 'passwordResets.reset.consume',
            id: 'reset-1',
            codeHash: 'code-hash',
          },
          {
            type: 'accounts.account.updatePassword',
            id: 'account-1',
            passwordHash: 'new-password-hash',
            updatedAt: NOW,
          },
          {
            type: 'sessions.session.deleteAllOfAccount',
            accountId: 'account-1',
          },
          { type: 'sessions.session.create', session },
          {
            type: 'passwordResets.passwordChanged.send',
            email: 'ada@example.test',
            changedAt: NOW,
          },
        ],
      });
    });

    it('accepts the right code on its last attempt', () => {
      const reset = aReset({ codeAttemptsRemaining: 1 });

      expect(complete({ account, reset }, true).ok).toBe(true);
    });
  });
});

import { confirm } from '../confirm.process.js';
import { aPreRegistration, NOW } from './fixtures.js';

describe('confirm', () => {
  it('trades a matching code for a completion token valid one hour', () => {
    const decision = confirm(aPreRegistration(), true, 'token-hash', NOW);

    expect(decision).toEqual({
      ok: true,
      value: { completionTokenExpiresAt: new Date('2026-01-01T13:00:00.000Z') },
      effects: [
        {
          type: 'registrations.preRegistration.confirm',
          id: 'pre-1',
          completionTokenHash: 'token-hash',
          completionTokenExpiresAt: new Date('2026-01-01T13:00:00.000Z'),
        },
      ],
    });
  });

  it('refuses an unknown email with the same error as a wrong code, and counts nothing', () => {
    expect(confirm(undefined, true, 'token-hash', NOW)).toEqual({
      ok: false,
      error: 'invalid-code',
      effects: [],
    });
  });

  describe('attempts', () => {
    it('refuses a wrong code and counts the attempt', () => {
      expect(confirm(aPreRegistration(), false, 'token-hash', NOW)).toEqual({
        ok: false,
        error: 'invalid-code',
        effects: [{ type: 'registrations.code.attemptFailed', id: 'pre-1' }],
      });
    });

    it('invalidates the code on the last wrong attempt', () => {
      const lastAttempt = aPreRegistration({ codeAttemptsRemaining: 1 });

      expect(confirm(lastAttempt, false, 'token-hash', NOW)).toEqual({
        ok: false,
        error: 'code-exhausted',
        effects: [{ type: 'registrations.code.attemptFailed', id: 'pre-1' }],
      });
    });

    it('refuses even the right code once the attempts are exhausted', () => {
      const exhausted = aPreRegistration({ codeAttemptsRemaining: 0 });

      expect(confirm(exhausted, true, 'token-hash', NOW)).toEqual({
        ok: false,
        error: 'code-exhausted',
        effects: [],
      });
    });
  });

  describe('expiry', () => {
    const preRegistration = aPreRegistration({
      codeExpiresAt: new Date('2026-01-01T12:15:00.000Z'),
    });

    it('accepts the code until its expiry', () => {
      const justBefore = new Date('2026-01-01T12:14:59.999Z');

      expect(confirm(preRegistration, true, 'token-hash', justBefore).ok).toBe(
        true,
      );
    });

    it('refuses the code from its expiry on, without counting an attempt', () => {
      for (const codeMatches of [true, false]) {
        expect(
          confirm(
            preRegistration,
            codeMatches,
            'token-hash',
            new Date('2026-01-01T12:15:00.000Z'),
          ),
        ).toEqual({ ok: false, error: 'code-expired', effects: [] });
      }
    });

    it('reports exhaustion before expiry: asking a new code is the answer to both', () => {
      const both = aPreRegistration({
        codeAttemptsRemaining: 0,
        codeExpiresAt: new Date('2026-01-01T11:00:00.000Z'),
      });

      expect(confirm(both, true, 'token-hash', NOW)).toMatchObject({
        error: 'code-exhausted',
      });
    });
  });
});

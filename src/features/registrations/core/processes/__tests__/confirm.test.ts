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

  it('refuses a wrong code', () => {
    expect(confirm(aPreRegistration(), false, 'token-hash', NOW)).toEqual({
      ok: false,
      error: 'invalid-code',
    });
  });

  it('refuses an unknown email with the same error as a wrong code', () => {
    expect(confirm(undefined, true, 'token-hash', NOW)).toEqual({
      ok: false,
      error: 'invalid-code',
    });
  });
});

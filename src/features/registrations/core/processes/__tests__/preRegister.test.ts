import { preRegister } from '../preRegister.process.js';
import { NOW } from './fixtures.js';

describe('preRegister', () => {
  const secrets = { id: 'pre-1', code: 'ABCD1234', codeHash: 'code-hash' };

  it('stores the pending registration, with a code valid 15 minutes and 10 attempts', () => {
    const decision = preRegister('ada@example.test', secrets, NOW);

    expect(decision).toMatchObject({ ok: true });
    expect(decision.ok && decision.effects[0]).toEqual({
      type: 'registrations.preRegistration.create',
      preRegistration: {
        id: 'pre-1',
        email: 'ada@example.test',
        codeHash: 'code-hash',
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
    const decision = preRegister('ada@example.test', secrets, NOW);

    expect(decision.ok && decision.effects[1]).toEqual({
      type: 'registrations.code.send',
      email: 'ada@example.test',
      code: 'ABCD1234',
      validityMinutes: 15,
    });
  });

  it('normalises the email, both stored and mailed to', () => {
    const decision = preRegister('  Ada@Example.TEST ', secrets, NOW);

    expect(decision.ok && decision.effects).toEqual([
      expect.objectContaining({
        preRegistration: expect.objectContaining({ email: 'ada@example.test' }),
      }),
      expect.objectContaining({ email: 'ada@example.test' }),
    ]);
  });
});

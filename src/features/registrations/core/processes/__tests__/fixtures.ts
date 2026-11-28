import type { PreRegistration } from '../../data/PreRegistration.type.js';

export const NOW = new Date('2026-01-01T12:00:00.000Z');

export const aPreRegistration = (
  overrides: Partial<PreRegistration> = {},
): PreRegistration => ({
  id: 'pre-1',
  email: 'ada@example.test',
  codeHash: 'code-hash',
  codeExpiresAt: new Date('2026-01-01T12:15:00.000Z'),
  codeAttemptsRemaining: 10,
  lastCodeSentAt: NOW,
  completionTokenHash: null,
  completionTokenExpiresAt: null,
  createdAt: NOW,
  ...overrides,
});

import { HttpStatus } from '@nestjs/common';
import { ProblemException } from '../../../../problem/problem.exception.js';

/** HTTP form (RFC 9457) of each refusal a password-resets process can return. */
export const passwordResetProblems = {
  'invalid-code': () =>
    new ProblemException(
      HttpStatus.BAD_REQUEST,
      'password-reset/invalid-code',
      'Invalid reset code',
    ),
  'code-expired': () =>
    new ProblemException(
      HttpStatus.BAD_REQUEST,
      'password-reset/code-expired',
      'Reset code expired',
      { detail: 'Request a new code.' },
    ),
  'code-exhausted': () =>
    new ProblemException(
      HttpStatus.BAD_REQUEST,
      'password-reset/code-exhausted',
      'Too many wrong attempts',
      { detail: 'This code no longer works: request a new one.' },
    ),
} as const;

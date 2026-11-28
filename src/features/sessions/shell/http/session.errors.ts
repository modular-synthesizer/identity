import { HttpStatus } from '@nestjs/common';
import { ProblemException } from '../../../../problem/problem.exception.js';

/** HTTP form (RFC 9457) of each refusal a sessions process can return. */
export const sessionProblems = {
  'invalid-credentials': () =>
    new ProblemException(
      HttpStatus.UNAUTHORIZED,
      'session/invalid-credentials',
      'Invalid credentials',
    ),
  unauthenticated: () =>
    new ProblemException(
      HttpStatus.UNAUTHORIZED,
      'session/unauthenticated',
      'Unauthenticated',
    ),
} as const;

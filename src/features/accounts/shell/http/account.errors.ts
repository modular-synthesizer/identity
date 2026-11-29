import { HttpStatus } from '@nestjs/common';
import { ProblemException } from '../../../../problem/problem.exception.js';

/** HTTP form (RFC 9457) of each refusal about accounts. */
export const accountProblems = {
  'username-taken': () =>
    new ProblemException(
      HttpStatus.CONFLICT,
      'account/username-taken',
      'Username already taken',
    ),
  'account-not-found': () =>
    new ProblemException(
      HttpStatus.NOT_FOUND,
      'account/not-found',
      'Account not found',
    ),
} as const;

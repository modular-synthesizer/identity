import { HttpStatus } from '@nestjs/common';
import { ProblemException } from '../../../../problem/problem.exception.js';

/** HTTP form (RFC 9457) of each refusal a registrations process can return. */
export const registrationProblems = {
  'invalid-code': () =>
    new ProblemException(
      HttpStatus.BAD_REQUEST,
      'registration/invalid-code',
      'Invalid confirmation code',
    ),
  'invalid-completion-token': () =>
    new ProblemException(
      HttpStatus.UNAUTHORIZED,
      'registration/invalid-completion-token',
      'Invalid completion token',
    ),
} as const;

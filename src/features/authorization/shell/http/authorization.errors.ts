import { HttpStatus } from '@nestjs/common';
import { ProblemException } from '../../../../problem/problem.exception.js';

/** HTTP form (RFC 9457) of each refusal about roles and permissions. */
export const authorizationProblems = {
  'role-not-found': () =>
    new ProblemException(
      HttpStatus.NOT_FOUND,
      'role/not-found',
      'Role not found',
    ),
  'permission-not-found': () =>
    new ProblemException(
      HttpStatus.NOT_FOUND,
      'permission/not-found',
      'Permission not found',
    ),
  'invalid-role-name': () =>
    new ProblemException(
      HttpStatus.BAD_REQUEST,
      'role/invalid-name',
      'Invalid role name',
      {
        detail:
          '2 to 32 lower-case letters, digits or "-", starting with a letter.',
      },
    ),
  'role-name-taken': () =>
    new ProblemException(
      HttpStatus.CONFLICT,
      'role/name-taken',
      'Role name already taken',
    ),
  'last-admin': () =>
    new ProblemException(
      HttpStatus.CONFLICT,
      'role/last-admin',
      'No account would hold roles:manage any more',
    ),
} as const;

import {
  applyDecorators,
  type CanActivate,
  createParamDecorator,
  type ExecutionContext,
  HttpStatus,
  Inject,
  Injectable,
  SetMetadata,
  UseGuards,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ApiBearerAuth } from '@nestjs/swagger';
import { bearerToken } from '../features/shared/shell/http/bearer.js';
import { ProblemException } from '../problem/problem.exception.js';
import { ApiProblemResponse } from '../problem/problem.openapi.js';
import { AccessTokens, type AccessTokenSubject } from './access-tokens.js';

type AuthenticatedRequest = {
  headers: { authorization?: string };
  auth?: AccessTokenSubject;
};

/** Same code as a refused session in v1: for the front, both mean "sign in again". */
export const unauthenticated = () =>
  new ProblemException(
    HttpStatus.UNAUTHORIZED,
    'session/unauthenticated',
    'Unauthenticated',
  );

/** A valid token, without a permission the route requires. */
export const forbidden = () =>
  new ProblemException(
    HttpStatus.FORBIDDEN,
    'authorization/forbidden',
    'Forbidden',
  );

const REQUIRED_PERMISSIONS = 'requiredPermissions';

/**
 * Lets a request through only with a valid access token (`Authorization: Bearer <JWT>`)
 * that carries every permission `@RequirePermissions()` lists, and hands what it says to
 * the handler through `@CurrentAuth()`. Checks the signature only: no database read, as
 * any other service would.
 */
@Injectable()
export class AccessTokenGuard implements CanActivate {
  constructor(
    @Inject(AccessTokens) private readonly tokens: AccessTokens,
    @Inject(Reflector) private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = bearerToken(request.headers.authorization);
    const auth =
      token === undefined ? undefined : await this.tokens.verify(token);
    if (!auth) throw unauthenticated();

    const required =
      this.reflector.getAllAndOverride<string[] | undefined>(
        REQUIRED_PERMISSIONS,
        [context.getHandler(), context.getClass()],
      ) ?? [];
    if (!required.every((permission) => auth.permissions.includes(permission)))
      throw forbidden();

    request.auth = auth;
    return true;
  }
}

/**
 * Requires a valid access token, and all of `permissions` in it (on a handler, or on a
 * controller for all its handlers; a handler's list replaces its controller's). With no
 * permission, only requires the token. Documents both in the OpenAPI contract.
 */
export const RequirePermissions = (...permissions: string[]) =>
  applyDecorators(
    SetMetadata(REQUIRED_PERMISSIONS, permissions),
    UseGuards(AccessTokenGuard),
    ApiBearerAuth('accessToken'),
    ApiProblemResponse(401, ['session/unauthenticated']),
    ...(permissions.length === 0
      ? []
      : [
          ApiProblemResponse(
            403,
            ['authorization/forbidden'],
            `\`authorization/forbidden\`: the access token lacks one of ${permissions
              .map((permission) => `\`${permission}\``)
              .join(', ')}.`,
          ),
        ]),
  );

/** The bearer of the access token, in a handler protected by `AccessTokenGuard`. */
export const CurrentAuth = createParamDecorator(
  (_: unknown, context: ExecutionContext): AccessTokenSubject => {
    const { auth } = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (!auth) throw new Error('@CurrentAuth() used without AccessTokenGuard');
    return auth;
  },
);

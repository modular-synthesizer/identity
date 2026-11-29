import {
  type CanActivate,
  createParamDecorator,
  type ExecutionContext,
  HttpStatus,
  Inject,
  Injectable,
} from '@nestjs/common';
import { bearerToken } from '../features/shared/shell/http/bearer.js';
import { ProblemException } from '../problem/problem.exception.js';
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

/**
 * Lets a request through only with a valid access token (`Authorization: Bearer <JWT>`),
 * and hands what it says to the handler through `@CurrentAuth()`. Checks the signature
 * only: no database read, as any other service would.
 */
@Injectable()
export class AccessTokenGuard implements CanActivate {
  constructor(@Inject(AccessTokens) private readonly tokens: AccessTokens) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = bearerToken(request.headers.authorization);
    const auth =
      token === undefined ? undefined : await this.tokens.verify(token);
    if (!auth) throw unauthenticated();
    request.auth = auth;
    return true;
  }
}

/** The bearer of the access token, in a handler protected by `AccessTokenGuard`. */
export const CurrentAuth = createParamDecorator(
  (_: unknown, context: ExecutionContext): AccessTokenSubject => {
    const { auth } = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (!auth) throw new Error('@CurrentAuth() used without AccessTokenGuard');
    return auth;
  },
);

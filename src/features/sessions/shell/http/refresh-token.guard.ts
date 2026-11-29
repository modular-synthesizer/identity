import {
  type CanActivate,
  createParamDecorator,
  type ExecutionContext,
  Inject,
  Injectable,
} from '@nestjs/common';
import type { Session } from '../../core/data/Session.type.js';
import { bearerToken } from '../../../shared/shell/http/bearer.js';
import { SessionsService } from '../sessions.service.js';

type RefreshRequest = {
  headers: { authorization?: string };
  session?: Session;
};

/**
 * Lets a request through only with a valid refresh token (`Authorization: Bearer`), and
 * hands its session to the handler through `@CurrentSession()`. Guards the renewal route
 * only: everywhere else, the access token is required.
 */
@Injectable()
export class RefreshTokenGuard implements CanActivate {
  constructor(
    @Inject(SessionsService) private readonly sessions: SessionsService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RefreshRequest>();
    request.session = await this.sessions.authenticate(
      bearerToken(request.headers.authorization),
    );
    return true;
  }
}

/** The session of the request, in a handler protected by `RefreshTokenGuard`. */
export const CurrentSession = createParamDecorator(
  (_: unknown, context: ExecutionContext) => {
    const { session } = context.switchToHttp().getRequest<RefreshRequest>();
    if (!session)
      throw new Error('@CurrentSession() used without RefreshTokenGuard');
    return session;
  },
);

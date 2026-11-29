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

type AuthenticatedRequest = {
  headers: { authorization?: string };
  session?: Session;
};

/**
 * Lets a request through only with a valid session token (`Authorization: Bearer`), and
 * hands the session to the handler through `@CurrentSession()`.
 */
@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    @Inject(SessionsService) private readonly sessions: SessionsService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    request.session = await this.sessions.authenticate(
      bearerToken(request.headers.authorization),
    );
    return true;
  }
}

/** The session of the request, in a handler protected by `SessionGuard`. */
export const CurrentSession = createParamDecorator(
  (_: unknown, context: ExecutionContext) => {
    const { session } = context
      .switchToHttp()
      .getRequest<AuthenticatedRequest>();
    if (!session)
      throw new Error('@CurrentSession() used without SessionGuard');
    return session;
  },
);

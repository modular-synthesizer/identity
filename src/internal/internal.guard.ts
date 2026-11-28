import {
  type CanActivate,
  type ExecutionContext,
  HttpStatus,
  Inject,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, timingSafeEqual } from 'node:crypto';
import type { Env } from '../config/env.js';
import { ProblemException } from '../problem/problem.exception.js';

/**
 * Protects `/internal/*` routes, called by Vercel Cron with `Authorization: Bearer <CRON_SECRET>`.
 * Without a configured secret, every call is refused.
 */
@Injectable()
export class InternalGuard implements CanActivate {
  constructor(
    @Inject(ConfigService) private readonly config: ConfigService<Env, true>,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context
      .switchToHttp()
      .getRequest<{ headers: Record<string, unknown> }>();
    const secret = this.config.get('CRON_SECRET', { infer: true });
    if (isAuthorized(request.headers.authorization, secret)) {
      return true;
    }
    throw new ProblemException(
      HttpStatus.UNAUTHORIZED,
      'internal/unauthorized',
      'Unauthorized',
    );
  }
}

/** Constant-time comparison of the bearer token with the expected secret. */
export function isAuthorized(
  authorization: unknown,
  secret: string | undefined,
): boolean {
  if (secret === undefined || typeof authorization !== 'string') {
    return false;
  }
  return timingSafeEqual(sha256(authorization), sha256(`Bearer ${secret}`));
}

function sha256(value: string): Buffer {
  return createHash('sha256').update(value).digest();
}

import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Inject,
  Logger,
} from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import type { StandardSchemaV1 } from '@standard-schema/spec';
import { describeError } from '../logging/redact.js';
import {
  ProblemException,
  type ProblemDetails,
  problemType,
} from './problem.exception.js';

/** Turns every error into an RFC 9457 `application/problem+json` response. */
@Catch()
export class ProblemDetailsFilter implements ExceptionFilter {
  private readonly logger = new Logger(ProblemDetailsFilter.name);

  constructor(
    @Inject(HttpAdapterHost) private readonly adapterHost: HttpAdapterHost,
  ) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const problem = this.toProblem(exception);
    const { httpAdapter } = this.adapterHost;
    const response = host.switchToHttp().getResponse();
    httpAdapter.setHeader(response, 'Content-Type', 'application/problem+json');
    httpAdapter.reply(response, problem, problem.status);
  }

  private toProblem(exception: unknown): ProblemDetails {
    if (exception instanceof ProblemException) {
      return exception.toProblem();
    }
    if (exception instanceof HttpException) {
      // Raised by the framework itself: unknown route (404), body too large (413)...
      const status = exception.getStatus();
      const code = `http/${httpStatusSlug(status)}`;
      return {
        type: problemType(code),
        title: exception.message,
        status,
        code,
      };
    }
    this.logger.error(describeError(exception));
    return {
      type: problemType('internal/error'),
      title: 'Internal server error',
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      code: 'internal/error',
    };
  }
}

/** `exceptionFactory` of the global `StandardSchemaValidationPipe`. */
export function invalidRequest(
  issues: readonly StandardSchemaV1.Issue[],
): ProblemException {
  return new ProblemException(
    HttpStatus.BAD_REQUEST,
    'request/invalid',
    'Invalid request',
    {
      errors: issues.map((issue) => ({
        path: issuePath(issue),
        message: issue.message,
      })),
    },
  );
}

function issuePath(issue: StandardSchemaV1.Issue): string {
  return (issue.path ?? [])
    .map((segment) =>
      String(typeof segment === 'object' ? segment.key : segment),
    )
    .join('.');
}

function httpStatusSlug(status: number): string {
  const name = HttpStatus[status] as string | undefined;
  return name ? name.toLowerCase().replaceAll('_', '-') : String(status);
}

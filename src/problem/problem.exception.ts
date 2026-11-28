import { HttpException } from '@nestjs/common';
import type { ProblemDetails } from './problem.openapi.js';

export type { ProblemDetails };

/**
 * The one exception the service throws on purpose. Anything else reaching the filter is
 * a bug and becomes a 500 `internal/error`.
 */
export class ProblemException extends HttpException {
  constructor(
    status: number,
    readonly code: string,
    readonly title: string,
    readonly extra: { detail?: string; errors?: ProblemDetails['errors'] } = {},
  ) {
    super(title, status);
  }

  toProblem(): ProblemDetails {
    return {
      type: problemType(this.code),
      title: this.title,
      status: this.getStatus(),
      code: this.code,
      ...(this.extra.detail !== undefined && { detail: this.extra.detail }),
      ...(this.extra.errors !== undefined && { errors: this.extra.errors }),
    };
  }
}

export function problemType(code: string): string {
  return `urn:identity:problem:${code}`;
}

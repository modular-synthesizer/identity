import {
  ApiResponse,
  type ContentObject,
  type OpenAPIObject,
  type SchemaObject,
} from '@nestjs/swagger';
import { z } from 'zod';

/** Body of an `application/problem+json` response (RFC 9457), plus our stable `code`. */
export const problemSchema = z.object({
  type: z.string().describe('`urn:identity:problem:<code>`.'),
  title: z.string(),
  status: z.int(),
  code: z
    .string()
    .describe(
      'Stable, machine-readable identifier the front relies on, e.g. `registration/invalid-code`. ' +
        'Besides the codes listed on each response, the framework may answer `http/<status>` ' +
        '(unknown route, body too large...).',
    ),
  detail: z.string().optional(),
  errors: z
    .array(z.object({ path: z.string(), message: z.string() }))
    .optional()
    .describe('Per-field errors of `request/invalid`.'),
});

export type ProblemDetails = z.infer<typeof problemSchema>;

const PROBLEM_REF = '#/components/schemas/Problem';

const problemContent = (codes: readonly string[]): ContentObject => ({
  'application/problem+json': {
    schema: {
      allOf: [
        { $ref: PROBLEM_REF },
        {
          type: 'object',
          properties: { code: { type: 'string', enum: [...codes] } },
        },
      ],
    },
  },
});

/**
 * Documents an error response: a problem whose `code` is one of `codes`. The front can
 * then narrow on `code` with generated types.
 */
export const ApiProblemResponse = (
  status: number,
  codes: readonly [string, ...string[]],
  description = codes.map((code) => `\`${code}\``).join(', '),
) => ApiResponse({ status, description, content: problemContent(codes) });

/**
 * Completes the generated document: registers the `Problem` schema the error responses
 * point to, and documents on every operation the 500 any of them can answer.
 */
export function documentProblems(document: OpenAPIObject): OpenAPIObject {
  const { $schema: _, ...problem } = z.toJSONSchema(problemSchema, {
    target: 'openapi-3.0',
  });
  document.components = {
    ...document.components,
    schemas: {
      ...document.components?.schemas,
      Problem: problem as SchemaObject,
    },
  };
  for (const methods of Object.values(document.paths)) {
    for (const operation of Object.values(methods)) {
      if (typeof operation !== 'object' || !('responses' in operation)) {
        continue;
      }
      operation.responses['500'] ??= {
        description: '`internal/error`: an unexpected failure, logged.',
        content: problemContent(['internal/error']),
      };
    }
  }
  return document;
}

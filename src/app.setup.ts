import { StandardSchemaValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpAdapterHost } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import type { Env } from './config/env.js';
import {
  invalidRequest,
  ProblemDetailsFilter,
} from './problem/problem.filter.js';
import { documentProblems } from './problem/problem.openapi.js';

/** Everything `main.ts` and the tests apply to the application, so they run the same app. */
export function configureApp(
  app: NestExpressApplication,
): NestExpressApplication {
  const config = app.get<ConfigService<Env, true>>(ConfigService);

  app.enableCors({ origin: config.get('CORS_ORIGINS', { infer: true }) });
  app.useGlobalPipes(
    new StandardSchemaValidationPipe({ exceptionFactory: invalidRequest }),
  );
  app.useGlobalFilters(new ProblemDetailsFilter(app.get(HttpAdapterHost)));

  // The API is public and its contract is what the front generates its types from,
  // so the document is served in every environment.
  const document = new DocumentBuilder()
    .setTitle('identity')
    .setDescription(
      'Registration, sign-in, sessions and profile of Synple users. ' +
        'Every error is an RFC 9457 `application/problem+json` body (`Problem`), ' +
        'whose `code` is stable.',
    )
    .setVersion('1')
    .addBearerAuth({
      type: 'http',
      scheme: 'bearer',
      // Opaque random tokens, only their hash is stored: not JWTs.
      bearerFormat: undefined,
      description:
        'A session token (from `POST /sessions` or the completion), or, on ' +
        '`POST /registrations/completion` only, the completion token.',
    })
    .build();
  SwaggerModule.setup('docs', app, () =>
    documentProblems(
      SwaggerModule.createDocument(app, document, {
        // Generated clients name their functions after these: `signIn`, not `SessionsController_signIn`.
        operationIdFactory: (_controller, method) => method,
      }),
    ),
  );

  return app;
}

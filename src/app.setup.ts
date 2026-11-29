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

/**
 * Version of `swagger-ui-dist` installed with `@nestjs/swagger`, for the CDN copy of the UI
 * assets (a test checks they match).
 */
export const SWAGGER_UI_VERSION = '5.35.0';
const SWAGGER_UI_CDN = `https://cdn.jsdelivr.net/npm/swagger-ui-dist@${SWAGGER_UI_VERSION}`;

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
  // so the document (`/docs-json`, `/docs-yaml`) is served in every environment. The UI
  // (`/docs`) is not served in production: no extra surface there, only on previews.
  const vercelEnv = config.get('VERCEL_ENV', { infer: true });
  const document = new DocumentBuilder()
    .setTitle('identity')
    .setDescription(
      'Registration, sign-in, sessions, profile and permissions of Synple users. ' +
        'Every error is an RFC 9457 `application/problem+json` body (`Problem`), ' +
        'whose `code` is stable.',
    )
    .setVersion('2')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description:
          'An access token (JWT signed with EdDSA, 5 minutes), from the sign-in, the ' +
          'completion or `POST /sessions/current/token`. Its public keys are at ' +
          '`/.well-known/jwks.json`.',
      },
      'accessToken',
    )
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        // Opaque random tokens, only their hash is stored: not JWTs.
        bearerFormat: undefined,
        description:
          'The refresh token (opaque), from the sign-in or the completion. Only ' +
          '`POST /sessions/current/token` accepts it.',
      },
      'refreshToken',
    )
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        // Opaque random tokens, only their hash is stored: not JWTs.
        bearerFormat: undefined,
        description:
          'The completion token (opaque), from `POST /registrations/confirmation`.',
      },
      'completionToken',
    )
    .build();
  SwaggerModule.setup(
    'docs',
    app,
    () =>
      documentProblems(
        SwaggerModule.createDocument(app, document, {
          // Generated clients name their functions after these: `signIn`, not `SessionsController_signIn`.
          operationIdFactory: (_controller, method) => method,
        }),
      ),
    {
      ui: vercelEnv !== 'production',
      // On Vercel the function bundle leaves out swagger-ui-dist's static files (the
      // page then loads but stays blank): the page loads them from a pinned CDN copy.
      ...(vercelEnv !== undefined && {
        customCssUrl: `${SWAGGER_UI_CDN}/swagger-ui.css`,
        customJs: [
          `${SWAGGER_UI_CDN}/swagger-ui-bundle.js`,
          `${SWAGGER_UI_CDN}/swagger-ui-standalone-preset.js`,
        ],
      }),
    },
  );

  return app;
}

import { StandardSchemaValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpAdapterHost } from '@nestjs/core';
import type { NestNodeApplication } from '@nestjs/platform-node';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import type { Env } from './config/env.js';
import {
  invalidRequest,
  ProblemDetailsFilter,
} from './problem/problem.filter.js';

/** Everything `main.ts` and the tests apply to the application, so they run the same app. */
export function configureApp(app: NestNodeApplication): NestNodeApplication {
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
      'Registration, sign-in, sessions and profile of Synple users.',
    )
    .setVersion('1')
    .addBearerAuth()
    .build();
  SwaggerModule.setup('docs', app, () =>
    SwaggerModule.createDocument(app, document),
  );

  return app;
}

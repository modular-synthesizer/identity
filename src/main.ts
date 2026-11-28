import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import { configureApp } from './app.setup.js';
import { RedactingLogger } from './logging/redacting.logger.js';

async function bootstrap() {
  // Express: the adapter Vercel's NestJS runtime documents and serves.
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    // One JSON object per line in production (Vercel Runtime Logs), readable text locally.
    logger: new RedactingLogger({
      json: process.env.NODE_ENV === 'production',
    }),
  });
  configureApp(app);
  await app.listen(process.env.PORT ?? 3000);
}
// Not awaited: under Vercel's runtime (which intercepts `listen()`), a top-level await here
// left every request hanging until the 60 s timeout (reproduced with `vercel dev`).
void bootstrap();

import { NestFactory } from '@nestjs/core';
import { type NestNodeApplication, NodeAdapter } from '@nestjs/platform-node';
import { AppModule } from './app.module.js';
import { configureApp } from './app.setup.js';
import { RedactingLogger } from './logging/redacting.logger.js';

async function bootstrap() {
  const app = await NestFactory.create<NestNodeApplication>(
    AppModule,
    new NodeAdapter(),
    {
      // One JSON object per line in production (Vercel Runtime Logs), readable text locally.
      logger: new RedactingLogger({
        json: process.env.NODE_ENV === 'production',
      }),
    },
  );
  configureApp(app);
  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();

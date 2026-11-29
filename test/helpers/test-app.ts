import { PGlite } from '@electric-sql/pglite';
import { getDrizzleToken } from '@nestjs/drizzle';
import { InMemoryMailTransport, MailTransport } from '@nestjs/mail';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import {
  type DispatchFunc,
  type InjectOptions,
  inject,
  type Response,
} from 'light-my-request';
import { join } from 'node:path';
import { AppModule } from '../../src/app.module.js';
import { configureApp } from '../../src/app.setup.js';
import { Clock } from '../../src/clock/clock.js';
import type { Database } from '../../src/database/database.module.js';
import * as schema from '../../src/database/schema.js';
import { syncPermissionCatalog } from '../../src/features/authorization/shell/catalog-sync.js';
import { FakeClock } from './fake-clock.js';

export { TEST_CRON_SECRET } from './test-env.js';

export interface TestApp {
  app: NestExpressApplication;
  /** Sends a fake request to the application, without a socket or a listening server. */
  inject(options: InjectOptions | string): Promise<Response>;
  db: Database;
  mailbox: InMemoryMailTransport;
  clock: FakeClock;
  close(): Promise<void>;
}

/**
 * The real application, wired exactly as in production, except for three providers:
 * a fresh in-memory Postgres (PGlite) with every migration applied, an in-memory mailbox,
 * and a controllable clock. Requests go through `inject()` (light-my-request on the Express
 * handler), without a listening server.
 */
export async function createTestApp(): Promise<TestApp> {
  const client = new PGlite();
  const db = drizzle({ client, schema, casing: 'snake_case' });
  await migrate(db, {
    migrationsFolder: join(import.meta.dirname, '../../drizzle'),
  });
  // As the build does after the migrations.
  await syncPermissionCatalog(db);

  const mailbox = new InMemoryMailTransport();
  const clock = new FakeClock();

  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(getDrizzleToken())
    .useValue(db)
    .overrideProvider(MailTransport)
    .useValue(mailbox)
    .overrideProvider(Clock)
    .useValue(clock)
    .compile();

  const app = configureApp(
    moduleRef.createNestApplication<NestExpressApplication>(),
  );
  await app.init();
  const handler = app.getHttpAdapter().getInstance() as DispatchFunc;

  return {
    app,
    inject: (options) => inject(handler, options),
    db,
    mailbox,
    clock,
    close: () => app.close(),
  };
}

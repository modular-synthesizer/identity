import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DrizzleModule } from '@nestjs/drizzle';
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import { drizzle } from 'drizzle-orm/node-postgres';
import type { Env } from '../config/env.js';
import * as schema from './schema.js';

/**
 * The database as the shell sees it, whatever the driver: node-postgres in production,
 * PGlite in tests. Both support interactive transactions, which the service relies on.
 */
export type Database = PgDatabase<PgQueryResultHKT, typeof schema>;

@Module({
  imports: [
    DrizzleModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        drizzle,
        connection: {
          connectionString: config.get('DATABASE_URL', { infer: true }),
        },
        schema,
        casing: 'snake_case' as const,
      }),
    }),
  ],
})
export class DatabaseModule {}

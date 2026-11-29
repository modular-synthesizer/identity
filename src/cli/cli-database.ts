import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import type { Database } from '../database/database.module.js';
import * as schema from '../database/schema.js';

/**
 * The database of a command-line script: the direct connection when there is one, like
 * the migrations (the pooled URL may not keep a transaction's advisory lock), otherwise
 * `DATABASE_URL`.
 */
export async function withCliDatabase<T>(
  run: (db: Database) => Promise<T>,
): Promise<T> {
  const connectionString =
    process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL_UNPOOLED or DATABASE_URL must be set');
  }
  const pool = new Pool({ connectionString });
  try {
    return await run(drizzle(pool, { schema, casing: 'snake_case' }));
  } finally {
    await pool.end();
  }
}

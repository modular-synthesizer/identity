import { defineConfig } from 'drizzle-kit';

// Migrations need a direct connection: the pooled URL (PgBouncer in transaction mode)
// does not support the session-level features drizzle-kit uses.
const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/database/schema.ts',
  out: './drizzle',
  casing: 'snake_case',
  ...(url !== undefined && { dbCredentials: { url } }),
});

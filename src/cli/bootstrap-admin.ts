// Designates the first administrator: `pnpm admin:bootstrap --email <email>`, on the compiled
// code (`pnpm build` first), against the database of DATABASE_URL_UNPOOLED or DATABASE_URL.
// The account must exist (registered through the API). Does nothing if an account already
// holds roles:manage.
import { parseArgs } from 'node:util';
import { maskEmails } from '../logging/redact.js';
import { bootstrapAdmin } from '../features/authorization/shell/bootstrap-admin.js';
import { withCliDatabase } from './cli-database.js';

async function main(): Promise<void> {
  const { values } = parseArgs({ options: { email: { type: 'string' } } });
  if (!values.email)
    throw new Error('usage: pnpm admin:bootstrap --email <email>');
  const email = values.email;

  const status = await withCliDatabase((db) =>
    bootstrapAdmin(db, email, new Date()),
  );
  console.log(
    status === 'promoted'
      ? `${maskEmails(email)} is now an administrator (role "admin").`
      : 'An account already holds roles:manage: nothing changed. Use the API.',
  );
}

main().catch((error: unknown) => {
  console.error(
    maskEmails(error instanceof Error ? error.message : String(error)),
  );
  process.exitCode = 1;
});

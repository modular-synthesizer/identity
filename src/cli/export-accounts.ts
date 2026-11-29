// Writes `[{ sub, email }]` for every account to a file, for the Ruby API to link its own
// accounts by email: `pnpm accounts:export --out <file>` (on the compiled code: `pnpm build`
// first), against the database of DATABASE_URL_UNPOOLED or DATABASE_URL. The file holds
// emails: it is created readable by its owner only, and must be deleted once imported.
import { writeFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { exportAccounts } from '../features/accounts/shell/export.js';
import { withCliDatabase } from './cli-database.js';

async function main(): Promise<void> {
  const { values } = parseArgs({ options: { out: { type: 'string' } } });
  if (!values.out) throw new Error('usage: pnpm accounts:export --out <file>');

  const exported = await withCliDatabase(exportAccounts);
  // `wx`: never overwrites a file, which could be another export not imported yet.
  await writeFile(values.out, `${JSON.stringify(exported, null, 2)}\n`, {
    mode: 0o600,
    flag: 'wx',
  });
  console.log(`${exported.length} account(s) written to ${values.out}.`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});

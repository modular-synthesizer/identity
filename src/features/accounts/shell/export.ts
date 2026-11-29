import { asc } from 'drizzle-orm';
import type { Database } from '../../../database/database.module.js';
import { accounts } from './db/accounts.table.js';

/** What another service needs to link its own accounts to these ones. */
export type ExportedAccount = { sub: string; email: string };

/** Every account, oldest first: its id (the `sub` of its tokens) and its normalised email. */
export async function exportAccounts(db: Database): Promise<ExportedAccount[]> {
  const rows = await db
    .select({ sub: accounts.id, email: accounts.email })
    .from(accounts)
    .orderBy(asc(accounts.id));
  return rows;
}

import { integer, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { accounts } from '../../../accounts/shell/db/accounts.table.js';

/** Storage of `PasswordReset` (core): at most one per account, gone with the account. */
export const passwordResets = pgTable('password_resets', {
  id: uuid().primaryKey(),
  accountId: uuid()
    .notNull()
    .unique()
    .references(() => accounts.id, { onDelete: 'cascade' }),
  codeHash: text().notNull(),
  codeExpiresAt: timestamp({ withTimezone: true, mode: 'date' }).notNull(),
  codeAttemptsRemaining: integer().notNull(),
  lastCodeSentAt: timestamp({ withTimezone: true, mode: 'date' }).notNull(),
  createdAt: timestamp({ withTimezone: true, mode: 'date' }).notNull(),
});

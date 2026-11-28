import { integer, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

/** Storage of `PreRegistration` (core). */
export const preRegistrations = pgTable('pre_registrations', {
  id: uuid().primaryKey(),
  email: text().notNull().unique(),
  codeHash: text().notNull(),
  codeExpiresAt: timestamp({ withTimezone: true, mode: 'date' }).notNull(),
  codeAttemptsRemaining: integer().notNull(),
  lastCodeSentAt: timestamp({ withTimezone: true, mode: 'date' }).notNull(),
  completionTokenHash: text().unique(),
  completionTokenExpiresAt: timestamp({ withTimezone: true, mode: 'date' }),
  createdAt: timestamp({ withTimezone: true, mode: 'date' }).notNull(),
});

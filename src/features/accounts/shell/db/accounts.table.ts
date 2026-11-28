import { pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

/** Storage of `Account` (core). Profile fields are typed columns (first normal form). */
export const accounts = pgTable('accounts', {
  id: uuid().primaryKey(),
  email: text().notNull().unique(),
  username: text().notNull(),
  usernameNormalized: text().notNull().unique(),
  passwordHash: text().notNull(),
  registrationNoticeSentAt: timestamp({ withTimezone: true, mode: 'date' }),
  createdAt: timestamp({ withTimezone: true, mode: 'date' }).notNull(),
  updatedAt: timestamp({ withTimezone: true, mode: 'date' }).notNull(),
});

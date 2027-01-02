import { sql } from 'drizzle-orm';
import {
  bigint,
  check,
  foreignKey,
  index,
  pgTable,
  smallint,
  text,
  uuid,
} from 'drizzle-orm/pg-core';
import { accounts } from './accounts.js';
import { activities } from './activities.js';
import { journalEntries } from './journal-entries.js';

export const entryLines = pgTable(
  'entry_lines',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id').notNull(),
    entryId: uuid('entry_id').notNull(),
    accountId: uuid('account_id').notNull(),
    activityId: uuid('activity_id'),
    amount: bigint('amount', { mode: 'number' }).notNull(),
    description: text('description'),
    position: smallint('position').notNull().default(0),
  },
  (table) => [
    index('entry_lines_entry_id_idx').on(table.entryId),
    index('entry_lines_account_id_idx').on(table.accountId),
    index('entry_lines_activity_id_idx').on(table.activityId),
    check('entry_lines_amount_not_zero', sql`${table.amount} <> 0`),
    foreignKey({
      name: 'entry_lines_entry_fk',
      columns: [table.entryId, table.userId],
      foreignColumns: [journalEntries.id, journalEntries.userId],
    }).onDelete('cascade'),
    foreignKey({
      name: 'entry_lines_account_fk',
      columns: [table.accountId, table.userId],
      foreignColumns: [accounts.id, accounts.userId],
    }),
    foreignKey({
      name: 'entry_lines_activity_fk',
      columns: [table.activityId, table.userId],
      foreignColumns: [activities.id, activities.userId],
    }),
  ],
);

export type EntryLine = typeof entryLines.$inferSelect;
export type NewEntryLine = typeof entryLines.$inferInsert;

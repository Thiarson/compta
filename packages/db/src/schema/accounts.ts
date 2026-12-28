import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import { users } from './users.js';

export const accountTypeEnum = pgEnum('account_type', [
  'asset',
  'liability',
  'equity',
  'income',
  'expense',
]);

export const accounts = pgTable(
  'accounts',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: text('name'),
    key: text('key', {
      enum: ['opening_balance', 'uncategorized_income', 'uncategorized_expense'],
    }),
    type: accountTypeEnum('type').notNull(),
    purpose: text('purpose', { enum: ['wallet', 'category', 'opening', 'debt'] }).notNull(),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (table) => [
    index('accounts_user_id_idx').on(table.userId),
    unique('accounts_user_key_unique').on(table.userId, table.key),
    unique('accounts_id_user_unique').on(table.id, table.userId),
    check('accounts_name_or_key', sql`num_nonnulls(${table.name}, ${table.key}) = 1`),
    check(
      'accounts_type_fits_purpose',
      sql`(${table.purpose} = 'wallet' AND ${table.type} = 'asset')
        OR (${table.purpose} = 'category' AND ${table.type} IN ('income', 'expense'))
        OR (${table.purpose} = 'opening' AND ${table.type} = 'equity')
        OR (${table.purpose} = 'debt' AND ${table.type} IN ('asset', 'liability'))`,
    ),
  ],
);

export type Account = typeof accounts.$inferSelect;
export type NewAccount = typeof accounts.$inferInsert;

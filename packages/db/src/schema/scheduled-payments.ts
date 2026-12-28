import { repeats } from '@compta/contracts';
import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  check,
  date,
  foreignKey,
  index,
  pgTable,
  smallint,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { accounts } from './accounts.js';
import { activities } from './activities.js';
import { users } from './users.js';

export const scheduledPayments = pgTable(
  'scheduled_payments',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    categoryId: uuid('category_id'),
    activityId: uuid('activity_id'),
    name: text('name').notNull(),
    amount: bigint('amount', { mode: 'number' }).notNull(),
    isApproximate: boolean('is_approximate').notNull(),
    repeat: text('repeat', { enum: repeats }).notNull(),
    dueDate: date('due_date').notNull(),
    dueDay: smallint('due_day').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index('scheduled_payments_user_id_idx').on(table.userId),
    check('scheduled_payments_amount_positive', sql`${table.amount} > 0`),
    check(
      'scheduled_payments_repeat_known',
      sql`${table.repeat} IN ('once', 'monthly', 'quarterly', 'yearly')`,
    ),
    check('scheduled_payments_due_day_in_month', sql`${table.dueDay} BETWEEN 1 AND 31`),
    foreignKey({
      name: 'scheduled_payments_category_fk',
      columns: [table.categoryId, table.userId],
      foreignColumns: [accounts.id, accounts.userId],
    }),
    foreignKey({
      name: 'scheduled_payments_activity_fk',
      columns: [table.activityId, table.userId],
      foreignColumns: [activities.id, activities.userId],
    }),
  ],
);

export type ScheduledPayment = typeof scheduledPayments.$inferSelect;
export type NewScheduledPayment = typeof scheduledPayments.$inferInsert;

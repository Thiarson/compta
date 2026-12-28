import { sql } from 'drizzle-orm';
import { bigint, check, date, pgTable, timestamp, unique, uuid } from 'drizzle-orm/pg-core';
import { users } from './users.js';

/** The budget of a month, and of the following ones until the next plan. */
export const budgetPlans = pgTable(
  'budget_plans',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    month: date('month').notNull(), // its first day
    income: bigint('income', { mode: 'number' }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('budget_plans_user_month_unique').on(table.userId, table.month),
    unique('budget_plans_id_user_unique').on(table.id, table.userId),
    check('budget_plans_month_first_day', sql`extract(day from ${table.month}) = 1`),
    check('budget_plans_income_not_negative', sql`${table.income} >= 0`),
  ],
);

export type BudgetPlan = typeof budgetPlans.$inferSelect;
export type NewBudgetPlan = typeof budgetPlans.$inferInsert;

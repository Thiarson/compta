import { sql } from 'drizzle-orm';
import { bigint, check, foreignKey, index, pgTable, primaryKey, uuid } from 'drizzle-orm/pg-core';
import { accounts } from './accounts.js';
import { budgetPlans } from './budget-plans.js';

/** What a plan gives to an expense category. */
export const budgetAmounts = pgTable(
  'budget_amounts',
  {
    planId: uuid('plan_id').notNull(),
    userId: uuid('user_id').notNull(),
    categoryId: uuid('category_id').notNull(),
    amount: bigint('amount', { mode: 'number' }).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.planId, table.categoryId] }),
    index('budget_amounts_category_id_idx').on(table.categoryId),
    check('budget_amounts_amount_positive', sql`${table.amount} > 0`),
    foreignKey({
      name: 'budget_amounts_plan_fk',
      columns: [table.planId, table.userId],
      foreignColumns: [budgetPlans.id, budgetPlans.userId],
    }).onDelete('cascade'),
    foreignKey({
      name: 'budget_amounts_category_fk',
      columns: [table.categoryId, table.userId],
      foreignColumns: [accounts.id, accounts.userId],
    }),
  ],
);

export type BudgetAmount = typeof budgetAmounts.$inferSelect;
export type NewBudgetAmount = typeof budgetAmounts.$inferInsert;

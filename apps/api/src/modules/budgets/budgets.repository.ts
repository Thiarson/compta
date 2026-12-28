import { accounts, budgetAmounts, budgetPlans, entryLines, journalEntries } from '@compta/db';
import { and, desc, eq, gte, inArray, isNull, lt, lte, or, sql } from 'drizzle-orm';
import { isInPeriod, linesOn } from '../ledger/ledger.queries.js';

import type { Database, DbTransaction } from '@compta/db';
import type { SaveBudgetBody, TransactionType } from '@compta/contracts';

const firstDayOf = (month: string) => `${month}-01`;

/** An archived category stays in the budget of the months before, and of the one it was archived in. */
const isCategoryIn = (month: string) =>
  and(
    eq(accounts.purpose, 'category'),
    eq(accounts.type, 'expense'),
    isNull(accounts.key),
    or(eq(accounts.isActive, true), sql`${accounts.deletedAt} >= ${firstDayOf(month)}::date`),
  );

export function buildBudgetsRepository(db: Database['db']) {
  return {
    async getLatestPlan(userId: string, month: string) {
      const [plan] = await db
        .select({
          id: budgetPlans.id,
          month: sql<string>`to_char(${budgetPlans.month}, 'YYYY-MM')`,
          income: budgetPlans.income,
        })
        .from(budgetPlans)
        .where(and(eq(budgetPlans.userId, userId), lte(budgetPlans.month, firstDayOf(month))))
        .orderBy(desc(budgetPlans.month))
        .limit(1);

      return plan as typeof plan | undefined;
    },

    async getAmounts(planId: string, month: string) {
      return db
        .select({ categoryId: budgetAmounts.categoryId, amount: budgetAmounts.amount })
        .from(budgetAmounts)
        .innerJoin(accounts, eq(accounts.id, budgetAmounts.categoryId))
        .where(and(eq(budgetAmounts.planId, planId), isCategoryIn(month)));
    },

    async countCategories(ids: string[], userId: string, month: string, tx: DbTransaction) {
      return tx.$count(
        accounts,
        and(inArray(accounts.id, ids), eq(accounts.userId, userId), isCategoryIn(month)),
      );
    },

    /** Also locks the plan, so that two requests never mix their amounts. */
    async savePlan(userId: string, month: string, income: number, tx: DbTransaction) {
      const [{ id }] = await tx
        .insert(budgetPlans)
        .values({ userId, month: firstDayOf(month), income })
        .onConflictDoUpdate({
          target: [budgetPlans.userId, budgetPlans.month],
          set: { income, updatedAt: new Date() },
        })
        .returning({ id: budgetPlans.id });

      return id;
    },

    async replaceAmounts(
      userId: string,
      planId: string,
      amounts: SaveBudgetBody['amounts'],
      tx: DbTransaction,
    ) {
      await tx.delete(budgetAmounts).where(eq(budgetAmounts.planId, planId));
      if (amounts.length === 0) return;

      await tx
        .insert(budgetAmounts)
        .values(amounts.map(({ categoryId, amount }) => ({ planId, userId, categoryId, amount })));
    },

    /** Totals per month and category, for the 3 months before the given one. */
    async getPastTotals(userId: string, month: string) {
      const pastMonth = sql<string>`to_char(${journalEntries.date}, 'YYYY-MM')`;
      const activeCategoryId = sql<
        string | null
      >`CASE WHEN ${accounts.key} IS NULL AND ${accounts.isActive} THEN ${accounts.id} END`;

      return db
        .select({
          month: pastMonth,
          type: sql<TransactionType>`${accounts.type}`,
          categoryId: activeCategoryId,
          amount: sql`abs(sum(${entryLines.amount}))`.mapWith(Number),
        })
        .from(entryLines)
        .innerJoin(journalEntries, eq(journalEntries.id, entryLines.entryId))
        .innerJoin(accounts, eq(accounts.id, entryLines.accountId))
        .where(
          and(
            eq(journalEntries.userId, userId),
            isNull(journalEntries.deletedAt),
            eq(accounts.purpose, 'category'),
            gte(journalEntries.date, sql`${firstDayOf(month)}::date - interval '3 months'`),
            lt(journalEntries.date, firstDayOf(month)),
          ),
        )
        .groupBy(pastMonth, accounts.type, activeCategoryId);
    },

    async getExpenses(userId: string, month: string) {
      const debt = linesOn(db, 'debt', 'debt');

      return db
        .select({
          id: entryLines.id,
          // the built-in "uncategorized" account is never exposed
          categoryId: sql<string | null>`CASE WHEN ${accounts.key} IS NULL THEN ${accounts.id} END`,
          description: sql<string | null>`coalesce(${journalEntries.description}, ${debt.name})`,
          amount: entryLines.amount,
          date: journalEntries.date,
        })
        .from(entryLines)
        .innerJoin(journalEntries, eq(journalEntries.id, entryLines.entryId))
        .innerJoin(
          accounts,
          and(
            eq(accounts.id, entryLines.accountId),
            eq(accounts.purpose, 'category'),
            eq(accounts.type, 'expense'),
          ),
        )
        .leftJoin(debt, eq(debt.entryId, journalEntries.id))
        .where(
          and(
            eq(journalEntries.userId, userId),
            isNull(journalEntries.deletedAt),
            isInPeriod(month),
          ),
        )
        .orderBy(desc(journalEntries.date), desc(journalEntries.createdAt));
    },
  };
}

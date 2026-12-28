import { NotFoundError } from '../../utils/http-error.js';

import type { Database } from '@compta/db';
import type { SaveBudgetBody } from '@compta/contracts';
import type { buildBudgetsRepository } from './budgets.repository.js';

type BudgetsRepository = ReturnType<typeof buildBudgetsRepository>;

function sumBy<Row extends { amount: number }, Key>(rows: Row[], keyOf: (row: Row) => Key) {
  const totals = new Map<Key, number>();
  for (const row of rows) totals.set(keyOf(row), (totals.get(keyOf(row)) ?? 0) + row.amount);
  return totals;
}

export function buildBudgetsService(db: Database['db'], budgetsRepository: BudgetsRepository) {
  return {
    async getBudget(userId: string, month: string) {
      const plan = await budgetsRepository.getLatestPlan(userId, month);
      if (!plan) return { plan: null };

      const amounts = await budgetsRepository.getAmounts(plan.id, month);

      return { plan: { month: plan.month, income: plan.income, amounts } };
    },

    async saveBudget(userId: string, month: string, { income, amounts }: SaveBudgetBody) {
      await db.transaction(async (tx) => {
        const ids = amounts.map(({ categoryId }) => categoryId);
        const found = await budgetsRepository.countCategories(ids, userId, month, tx);
        // also refuses a category sent twice
        if (found !== ids.length) {
          throw new NotFoundError('Category not found', 'CATEGORY_NOT_FOUND');
        }

        const planId = await budgetsRepository.savePlan(userId, month, income, tx);
        await budgetsRepository.replaceAmounts(userId, planId, amounts, tx);
      });
    },

    async getSuggestions(userId: string, month: string) {
      const totals = await budgetsRepository.getPastTotals(userId, month);
      const incomes = totals.filter(({ type }) => type === 'income');
      const expenses = totals.filter(({ type }) => type === 'expense');
      const monthlyIncomes = [...sumBy(incomes, (row) => row.month).values()];
      // someone who started last month has a single month to average
      const monthCount = new Set(totals.map((row) => row.month)).size;

      return {
        income: monthlyIncomes.length > 0 ? Math.min(...monthlyIncomes) : null,
        amounts: [...sumBy(expenses, (row) => row.categoryId)].flatMap(([categoryId, total]) =>
          categoryId ? { categoryId, amount: Math.round(total / monthCount) } : [],
        ),
      };
    },

    async getExpenses(userId: string, month: string) {
      return await budgetsRepository.getExpenses(userId, month);
    },
  };
}

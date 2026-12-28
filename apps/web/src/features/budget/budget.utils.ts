import { differenceInCalendarDays, endOfMonth } from 'date-fns';

import { savedOf } from '@/features/project/project.utils';

import type { BudgetPlan, Expense } from '@/features/budget/budget.hooks';
import type { Category } from '@/features/category/category.hooks';
import type { Project } from '@/features/project/project.hooks';

const NEAR_LIMIT = 0.8;

export const sumAmounts = (rows: { amount: number }[]) =>
  rows.reduce((total, { amount }) => total + amount, 0);

export const isNearLimit = (spent: number, limit: number) =>
  spent <= limit && spent >= limit * NEAR_LIMIT;

// Planned categories, then the spending that was not. A `null` category is uncategorized.
export function summarizeSpending(
  categories: Category[],
  amounts: BudgetPlan['amounts'],
  expenses: Expense[],
) {
  const spentOn = (categoryId: string | null) =>
    sumAmounts(expenses.filter((expense) => expense.categoryId === categoryId));

  const planned = categories.flatMap(({ id }) => {
    const limit = amounts.find(({ categoryId }) => categoryId === id)?.amount;
    return limit ? { categoryId: id, limit, spent: spentOn(id) } : [];
  });
  const unplanned = [...categories.map(({ id }) => id), null]
    .filter((id) => !planned.some(({ categoryId }) => categoryId === id))
    .map((categoryId) => ({ categoryId, spent: spentOn(categoryId) }))
    .filter(({ spent }) => spent > 0);

  return {
    planned,
    unplanned,
    limit: planned.reduce((total, { limit }) => total + limit, 0),
    spent: planned.reduce((total, { spent }) => total + spent, 0),
  };
}

// Projects have no history, so a past month plans what was really set aside: changing a project
// must not change it.
export function summarizeSavings(projects: Project[], month: string, currentMonth: string) {
  const monthly = projects.filter(({ kind }) => kind === 'monthly');
  const saved = monthly.reduce((total, project) => total + savedOf(project, month), 0);

  return {
    saved: Math.max(0, saved),
    planned: month < currentMonth ? Math.max(0, saved) : sumAmounts(monthly),
  };
}

// Today included.
export const daysLeftInMonth = (today: Date) =>
  differenceInCalendarDays(endOfMonth(today), today) + 1;

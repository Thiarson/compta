import { differenceInCalendarDays, endOfMonth } from 'date-fns';

import { savedOf } from '@/features/project/project.utils';
import { listMonthDues } from '@/features/scheduled-payment/scheduled-payment.utils';

import type { BudgetPlan, Expense } from '@/features/budget/budget.hooks';
import type { Category } from '@/features/category/category.hooks';
import type { Project } from '@/features/project/project.hooks';
import type { ScheduledPayment } from '@/features/scheduled-payment/scheduled-payment.hooks';

const NEAR_LIMIT = 0.8;

export const sumAmounts = (rows: { amount: number }[]) =>
  rows.reduce((total, { amount }) => total + amount, 0);

export const isNearLimit = (spent: number, limit: number) =>
  spent <= limit && spent >= limit * NEAR_LIMIT;

// What is still to pay in the month, per category.
export function summarizeDues(payments: ScheduledPayment[], month: string, currentMonth: string) {
  const totals = new Map<string | null, number>();
  for (const { payment, amount } of listMonthDues(payments, month, currentMonth)) {
    const categoryId = payment?.categoryId ?? null;
    totals.set(categoryId, (totals.get(categoryId) ?? 0) + amount);
  }
  return totals;
}

// Planned categories, then the spending that was not. A `null` category is uncategorized.
export function summarizeSpending(
  categories: Category[],
  amounts: BudgetPlan['amounts'],
  expenses: Expense[],
  dues = new Map<string | null, number>(),
) {
  const spentOn = (categoryId: string | null) =>
    sumAmounts(expenses.filter((expense) => expense.categoryId === categoryId));
  const dueOn = (categoryId: string | null) => dues.get(categoryId) ?? 0;

  const planned = categories.flatMap(({ id }) => {
    const limit = amounts.find(({ categoryId }) => categoryId === id)?.amount;
    return limit ? { categoryId: id, limit, spent: spentOn(id), due: dueOn(id) } : [];
  });
  const unplanned = [...categories.map(({ id }) => id), null]
    .filter((id) => !planned.some(({ categoryId }) => categoryId === id))
    .map((categoryId) => ({ categoryId, spent: spentOn(categoryId), due: dueOn(categoryId) }))
    .filter(({ spent, due }) => spent > 0 || due > 0);

  return {
    planned,
    unplanned,
    limit: planned.reduce((total, { limit }) => total + limit, 0),
    spent: planned.reduce((total, { spent }) => total + spent, 0),
    due: planned.reduce((total, { due }) => total + due, 0),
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

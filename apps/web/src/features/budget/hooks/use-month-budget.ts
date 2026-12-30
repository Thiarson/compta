import { useBudget, useMonthExpenses } from '@/features/budget/budget.hooks';
import { summarizeDues, summarizeSpending } from '@/features/budget/budget.utils';
import { useCategories } from '@/features/category/category.hooks';
import { useScheduledPayments } from '@/features/scheduled-payment/scheduled-payment.hooks';
import { toIsoPeriod } from '@/features/transaction/transaction.utils';
import { combineQueries } from '@/lib/queries';

export function useMonthBudget(month: string) {
  const budgetQuery = useBudget(month);
  const categoriesQuery = useCategories();
  const expensesQuery = useMonthExpenses(month);
  const paymentsQuery = useScheduledPayments();

  const currentMonth = toIsoPeriod('month', new Date());
  const plan = budgetQuery.data?.plan ?? null;
  const categories = categoriesQuery.data ?? [];
  const expenses = expensesQuery.data ?? [];
  const dues = summarizeDues(paymentsQuery.data ?? [], month, currentMonth);

  return {
    ...combineQueries(budgetQuery, categoriesQuery, expensesQuery, paymentsQuery),
    isCurrentMonth: month === currentMonth,
    plan,
    categories,
    expenses,
    dues,
    spending: summarizeSpending(categories, plan?.amounts ?? [], expenses, dues),
  };
}

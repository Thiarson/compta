import { useState } from 'react';

import { useBudget, useMonthExpenses } from '@/features/budget/budget.hooks';
import { useCategories } from '@/features/category/category.hooks';
import { useProjects } from '@/features/project/project.hooks';
import { useScheduledPayments } from '@/features/scheduled-payment/scheduled-payment.hooks';
import { shiftDate, toIsoPeriod } from '@/features/transaction/transaction.utils';
import { fromIsoDate } from '@/lib/utils';

export function useBudgetPage() {
  const [date, setDate] = useState(() => new Date());
  const [selectedDay, setSelectedDay] = useState<string>();
  const month = toIsoPeriod('month', date);
  const budgetQuery = useBudget(month);
  const categoriesQuery = useCategories();
  const expensesQuery = useMonthExpenses(month);
  const projectsQuery = useProjects();
  const paymentsQuery = useScheduledPayments();

  const queries = [budgetQuery, categoriesQuery, expensesQuery, projectsQuery, paymentsQuery];

  function retry() {
    for (const query of queries) if (query.isError) query.refetch();
  }

  function showMonth(newDate: Date) {
    setDate(newDate);
    setSelectedDay(undefined);
  }

  // The calendar also shows a few days of the months around.
  function selectDay(day: string | undefined) {
    if (day) setDate(fromIsoDate(day));
    setSelectedDay(day);
  }

  return {
    isPending: queries.some((query) => query.isPending),
    isError: queries.some((query) => query.isError),
    retry,
    plan: budgetQuery.data?.plan ?? null,
    categories: categoriesQuery.data ?? [],
    expenses: expensesQuery.data ?? [],
    projects: projectsQuery.data ?? [],
    payments: paymentsQuery.data ?? [],
    date,
    month,
    showMonth,
    stepMonth: (step: 1 | -1) => showMonth(shiftDate(date, 'month', step)),
    selectedDay,
    selectDay,
  };
}

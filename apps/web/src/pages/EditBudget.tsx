import { getRouteApi, useLocation, useRouter } from '@tanstack/react-router';

import { LoadError } from '@/components/errors/load-error';
import { PageSkeleton } from '@/components/page-skeleton';
import { summarizeSavings } from '@/features/budget/budget.utils';
import { BudgetForm } from '@/features/budget/components/budget-form';
import { useMonthBudget } from '@/features/budget/hooks/use-month-budget';
import { useProjects } from '@/features/project/project.hooks';
import { toIsoPeriod } from '@/features/transaction/transaction.utils';
import { combineQueries } from '@/lib/queries';

declare module '@tanstack/react-router' {
  interface HistoryState {
    isFromBudget?: boolean;
  }
}

const route = getRouteApi('/_authenticated/budget_/edit');

export function EditBudgetPage() {
  const currentMonth = toIsoPeriod('month', new Date());
  const { month = currentMonth } = route.useSearch();
  const router = useRouter();
  const isFromBudget = useLocation({ select: ({ state }) => state.isFromBudget ?? false });
  const budget = useMonthBudget(month);
  const projectsQuery = useProjects();
  const goals = combineQueries(projectsQuery);

  function leave() {
    // the budget is one step back, unless this page was opened from its address
    if (isFromBudget) router.history.back({ ignoreBlocker: true });
    else
      void router.navigate({
        to: '/budget',
        search: { month },
        replace: true,
        ignoreBlocker: true,
      });
  }

  if (budget.isPending || goals.isPending) return <PageSkeleton />;
  if (budget.isError || goals.isError) {
    return (
      <LoadError
        onRetry={() => {
          budget.retry();
          goals.retry();
        }}
      />
    );
  }
  return (
    <BudgetForm
      key={month}
      month={month}
      plan={budget.plan}
      categories={budget.categories}
      savings={summarizeSavings(projectsQuery.data ?? [], month, currentMonth).planned}
      expenses={budget.expenses}
      dues={budget.dues}
      onLeave={leave}
    />
  );
}

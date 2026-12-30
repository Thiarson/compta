import { getRouteApi } from '@tanstack/react-router';
import { endOfMonth } from 'date-fns';
import { ParaglideMessage } from '@inlang/paraglide-js-react';

import { EmptyState } from '@/components/empty-state';
import { LoadError } from '@/components/errors/load-error';
import { Headline } from '@/components/headline';
import { PageHeader } from '@/components/layout/page-header';
import { PageSkeleton } from '@/components/page-skeleton';
import { Strong } from '@/components/strong';
import { Button } from '@/components/ui/button';
import { daysLeftInMonth, summarizeSavings } from '@/features/budget/budget.utils';
import { PlanStrip } from '@/features/budget/components/plan-strip';
import { SpendingTable } from '@/features/budget/components/spending-table';
import { useMonthBudget } from '@/features/budget/hooks/use-month-budget';
import { SavingsGoals } from '@/features/project/components/savings-goals';
import { useProjects } from '@/features/project/project.hooks';
import { PeriodStepper } from '@/features/transaction/components/period-stepper';
import { toIsoPeriod } from '@/features/transaction/transaction.utils';
import { formatDate, formatMonth } from '@/lib/dates';
import { combineQueries } from '@/lib/queries';
import { formatCurrency, fromIsoDate, toIsoDate } from '@/lib/utils';
import { m } from '@/paraglide/messages';

const ROUND_TO = 100;

const route = getRouteApi('/_authenticated/budget');

export function BudgetPage() {
  const { month = toIsoPeriod('month', new Date()) } = route.useSearch();
  const navigate = route.useNavigate();
  const budget = useMonthBudget(month);
  const projectsQuery = useProjects();
  const goals = combineQueries(projectsQuery);
  const isPending = budget.isPending || goals.isPending;
  const isError = budget.isError || goals.isError;

  const { plan, categories, spending, isCurrentMonth } = budget;
  const today = new Date();
  const savings = summarizeSavings(projectsQuery.data ?? [], month, toIsoPeriod('month', today));
  const left = spending.limit - spending.spent;
  // to the hundred, as it is only an estimate
  const perDay = Math.floor((left - spending.due) / daysLeftInMonth(today) / ROUND_TO) * ROUND_TO;

  const openForm = () =>
    void navigate({ to: '/budget/edit', search: { month }, state: { isFromBudget: true } });

  return (
    <>
      <PageHeader title={m.budget()}>
        <PeriodStepper
          period="month"
          date={fromIsoDate(`${month}-01`)}
          onChange={(date) =>
            void navigate({
              search: (previous) => ({ ...previous, month: toIsoPeriod('month', date) }),
              replace: true,
              resetScroll: false,
            })
          }
        />
        {plan && (
          <Button variant="outline" onClick={openForm}>
            {m.budget_edit()}
          </Button>
        )}
      </PageHeader>

      {isPending ? (
        <PageSkeleton />
      ) : isError ? (
        <LoadError
          onRetry={() => {
            budget.retry();
            goals.retry();
          }}
        />
      ) : (
        <>
          {plan ? (
            <Headline
              title={
                spending.limit === 0
                  ? undefined
                  : left < 0
                    ? m.budget_headline_over({ amount: formatCurrency(-left) })
                    : m.budget_headline_left({ amount: formatCurrency(left) })
              }
              text={
                <>
                  {spending.due > 0 && m.budget_due({ amount: formatCurrency(spending.due) })}{' '}
                  {isCurrentMonth && perDay > 0 && (
                    <ParaglideMessage
                      message={spending.due > 0 ? m.budget_leaves_per_day : m.budget_per_day}
                      inputs={{
                        amount: formatCurrency(perDay),
                        date: formatDate(toIsoDate(endOfMonth(today))),
                      }}
                      markup={{ strong: Strong }}
                    />
                  )}
                </>
              }
            >
              {plan.month !== month && (
                <p className="text-muted-foreground">
                  {m.budget_reused({ month: formatMonth(fromIsoDate(`${plan.month}-01`)) })}
                </p>
              )}
              <PlanStrip income={plan.income} planned={spending.limit} savings={savings.planned} />
            </Headline>
          ) : (
            <EmptyState
              title={m.budget_empty()}
              description={m.budget_empty_description()}
              actionLabel={m.budget_create()}
              onAction={openForm}
            />
          )}

          <div className="flex flex-wrap gap-5 md:gap-6">
            {(spending.planned.length > 0 || spending.unplanned.length > 0) && (
              <div className="min-w-0 flex-[3_1_min(480px,100%)]">
                <SpendingTable spending={spending} categories={categories} month={month} />
              </div>
            )}
            <div className="min-w-0 flex-[2_1_min(300px,100%)]">
              <SavingsGoals projects={projectsQuery.data ?? []} month={month} />
            </div>
          </div>
        </>
      )}
    </>
  );
}

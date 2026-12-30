import { Link } from '@tanstack/react-router';

import { LoadError } from '@/components/errors/load-error';
import { Section } from '@/components/section';
import { sectionLinkClassName } from '@/components/section-link';
import { Bar } from '@/components/ui/bar';
import { Skeleton } from '@/components/ui/skeleton';
import { isNearLimit } from '@/features/budget/budget.utils';
import { BudgetStatus } from '@/features/budget/components/budget-status';
import { useMonthBudget } from '@/features/budget/hooks/use-month-budget';
import { toIsoPeriod } from '@/features/transaction/transaction.utils';
import { capitalize, formatMonthName } from '@/lib/dates';
import { formatCurrency } from '@/lib/utils';
import { m } from '@/paraglide/messages';

const MAX_WATCHED = 3;

export function MonthBudget() {
  const today = new Date();
  const { isPending, isError, retry, categories, spending } = useMonthBudget(
    toIsoPeriod('month', today),
  );
  const { planned, limit, spent } = spending;
  const left = limit - spent;
  // the ones all spent are fine: that is what they were for
  const watched = planned
    .filter((row) => row.spent !== row.limit)
    .filter((row) => row.spent > row.limit || isNearLimit(row.spent, row.limit))
    .toSorted((a, b) => b.spent / b.limit - a.spent / a.limit)
    .slice(0, MAX_WATCHED);

  return (
    <Section
      title={capitalize(m.budget_of_month({ month: formatMonthName(today) }))}
      action={
        <Link to="/budget" className={sectionLinkClassName}>
          {m.open_budget()}
        </Link>
      }
    >
      {isPending ? (
        <Skeleton className="h-32" />
      ) : isError ? (
        <LoadError isInPanel onRetry={retry} />
      ) : limit === 0 ? (
        <p className="text-muted-foreground">{m.budget_none_planned()}</p>
      ) : (
        <div className="flex flex-col gap-3 pt-3 tabular-nums">
          <p>
            <span className="font-heading text-2xl leading-tight font-semibold">
              {formatCurrency(Math.abs(left))}
            </span>{' '}
            {left < 0 ? m.over_budget() : m.left_to_spend()}
          </p>
          <Bar
            size="lg"
            max={limit}
            parts={[{ value: spent, className: left < 0 ? 'bg-destructive' : 'bg-primary' }]}
          />
          <p className="text-sm text-muted-foreground">
            {m.budget_spent_of({ spent: formatCurrency(spent), limit: formatCurrency(limit) })}
          </p>
          {watched.length > 0 && (
            <>
              <h3 className="pt-4 font-semibold">{m.budget_watch()}</h3>
              <ul aria-label={m.budget_watch()} className="flex flex-col gap-5 pt-1">
                {watched.map((row) => {
                  const name = categories.find(({ id }) => id === row.categoryId)?.name ?? '';
                  return (
                    <li key={row.categoryId} className="flex flex-col gap-2">
                      <div className="flex items-center justify-between gap-3">
                        <span className="min-w-0 truncate">{name}</span>
                        <BudgetStatus spent={row.spent} limit={row.limit} />
                      </div>
                      <Bar
                        label={`${name}: ${m.budget_spent_of({
                          spent: formatCurrency(row.spent),
                          limit: formatCurrency(row.limit),
                        })}`}
                        max={row.limit}
                        parts={[
                          {
                            value: row.spent,
                            className: row.spent > row.limit ? 'bg-destructive' : 'bg-primary',
                          },
                        ]}
                      />
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </div>
      )}
    </Section>
  );
}

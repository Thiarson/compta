import { getRouteApi } from '@tanstack/react-router';

import { LoadError } from '@/components/errors/load-error';
import { Headline } from '@/components/headline';
import { PageHeader } from '@/components/layout/page-header';
import { PageSkeleton } from '@/components/page-skeleton';
import { Section } from '@/components/section';
import { Legend } from '@/components/ui/legend';
import { useActivities, useActivityReport } from '@/features/activity/activity.hooks';
import { activityResults } from '@/features/activity/activity.utils';
import { useCategories } from '@/features/category/category.hooks';
import { MoneyFlowChart } from '@/features/report/components/money-flow-chart';
import { ResultsByActivity } from '@/features/report/components/results-by-activity';
import { SpendingShares } from '@/features/report/components/spending-shares';
import { moneyFlow } from '@/features/report/money-flow';
import { PeriodPicker } from '@/features/transaction/components/period-picker';
import { useTransactions } from '@/features/transaction/transaction.hooks';
import {
  isInPeriod,
  summarizeTransactions,
  toIsoPeriod,
  type Period,
} from '@/features/transaction/transaction.utils';
import { combineQueries } from '@/lib/queries';
import { formatCurrency, fromIsoDate } from '@/lib/utils';
import { m } from '@/paraglide/messages';

const periods: Period[] = ['month', 'year', 'all'];

const route = getRouteApi('/_authenticated/reports');

export function ReportsPage() {
  const search = route.useSearch();
  const navigate = route.useNavigate();
  const { period = 'month', month = toIsoPeriod('month', new Date()) } = search;
  const date = fromIsoDate(`${month}-01`);
  const transactionsQuery = useTransactions();
  const categoriesQuery = useCategories();
  const activitiesQuery = useActivities();
  const reportQuery = useActivityReport(toIsoPeriod(period, date));
  const { isPending, isError, retry } = combineQueries(
    transactionsQuery,
    categoriesQuery,
    activitiesQuery,
    reportQuery,
  );

  const allTransactions = transactionsQuery.data ?? [];
  const categories = categoriesQuery.data ?? [];
  const activities = activitiesQuery.data ?? [];
  const transactions = allTransactions.filter((transaction) =>
    isInPeriod(transaction.date, period, date),
  );
  const results = activityResults(activities, reportQuery.data ?? [], transactions);
  const { income, expense, balance } =
    activities.length > 0 ? results.total : summarizeTransactions(transactions);
  const buckets = moneyFlow(allTransactions, period, date);
  const isThisYear = period === 'year' && date.getFullYear() === new Date().getFullYear();
  const amount = formatCurrency(Math.abs(balance));

  const show = (changes: typeof search) =>
    void navigate({
      search: (previous) => ({ ...previous, ...changes }),
      replace: true,
      resetScroll: false,
    });

  function headline() {
    if (balance < 0) return m.report_lost({ amount });
    return isThisYear ? m.report_kept_this_year({ amount }) : m.report_kept({ amount });
  }

  return (
    <>
      <PageHeader title={m.reports()}>
        <PeriodPicker
          periods={periods}
          period={period}
          date={date}
          onPeriodChange={(next) => show({ period: next === 'month' ? undefined : next })}
          onDateChange={(next) => show({ month: toIsoPeriod('month', next) })}
        />
      </PageHeader>

      {isPending ? (
        <PageSkeleton />
      ) : isError ? (
        <LoadError onRetry={retry} />
      ) : income === 0 && expense === 0 ? (
        <p className="text-muted-foreground">{m.report_empty()}</p>
      ) : (
        <>
          <Headline
            title={headline()}
            text={m.report_in_and_out({
              income: formatCurrency(income),
              expense: formatCurrency(expense),
            })}
          />
          {buckets.length > 0 && (
            <Section
              title={m.money_in_and_out()}
              action={
                <Legend
                  items={[
                    { label: m.income(), className: 'bg-chart-income' },
                    { label: m.expenses(), className: 'bg-chart-expense' },
                  ]}
                />
              }
            >
              <MoneyFlowChart key={toIsoPeriod(period, date)} buckets={buckets} />
            </Section>
          )}
          {activities.length > 0 && <ResultsByActivity results={results} categories={categories} />}
          <SpendingShares
            transactions={transactions}
            categories={categories}
            period={search.period}
            month={month}
          />
        </>
      )}
    </>
  );
}

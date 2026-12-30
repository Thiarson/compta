import { LoadError } from '@/components/errors/load-error';
import { Skeleton } from '@/components/ui/skeleton';
import { useActivities, useActivityReport } from '@/features/activity/activity.hooks';
import { activityResults } from '@/features/activity/activity.utils';
import { ActivityResults } from '@/features/home/components/activity-results';
import { WeekIncome } from '@/features/home/components/week-income';
import { useTransactions } from '@/features/transaction/transaction.hooks';
import { isInPeriod, toIsoPeriod } from '@/features/transaction/transaction.utils';
import { combineQueries } from '@/lib/queries';

export function BusinessResults() {
  const today = new Date();
  const activitiesQuery = useActivities();
  const transactionsQuery = useTransactions();
  const reportQuery = useActivityReport(toIsoPeriod('month', today));
  const { isPending, isError, retry } = combineQueries(
    activitiesQuery,
    transactionsQuery,
    reportQuery,
  );

  if (isPending) return <Skeleton className="h-64" />;
  if (isError) return <LoadError onRetry={retry} />;

  const activities = activitiesQuery.data ?? [];
  const transactions = transactionsQuery.data ?? [];

  return (
    <>
      <ActivityResults
        results={activityResults(
          activities,
          reportQuery.data ?? [],
          transactions.filter(({ date }) => isInPeriod(date, 'month', today)),
        )}
      />
      <WeekIncome activities={activities} transactions={transactions} />
    </>
  );
}

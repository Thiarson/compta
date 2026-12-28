import { useState } from 'react';

import { LoadError } from '@/components/errors/load-error';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useActivityReport, type Activity } from '@/features/activity/activity.hooks';
import { ActivityReportRows } from '@/features/activity/components/activity-report-rows';
import { PeriodFilter } from '@/features/transaction/components/period-filter';
import {
  isInPeriod,
  periodLabel,
  shiftDate,
  toIsoPeriod,
} from '@/features/transaction/transaction.utils';
import { cn, toIsoDate } from '@/lib/utils';
import { m } from '@/paraglide/messages';

import type { Category } from '@/features/category/category.hooks';
import type { Period } from '@/features/transaction/transaction.utils';

export function ActivityReport({
  activities,
  categories,
}: {
  activities: Activity[];
  categories: Category[];
}) {
  const [date, setDate] = useState(() => new Date());
  const [period, setPeriod] = useState<Period>('month');
  const {
    data: totals,
    isPending,
    isError,
    isPlaceholderData,
    refetch,
  } = useActivityReport(toIsoPeriod(period, date));
  const categoryNames = new Map(categories.map(({ id, name }) => [id, name]));

  if (isError) return <LoadError onRetry={refetch} />;

  return (
    <Card>
      <CardHeader>
        <CardTitle level={2}>{m.activity_report()}</CardTitle>
        <CardDescription>{m.activity_report_description()}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <PeriodFilter
          withDay={false}
          period={period}
          label={periodLabel(period, date)}
          isCurrentPeriod={isInPeriod(toIsoDate(new Date()), period, date)}
          onPeriodChange={setPeriod}
          onStep={(step) => period !== 'all' && setDate(shiftDate(date, period, step))}
          onReset={() => setDate(new Date())}
        />
        {isPending ? (
          <Skeleton className="h-40 rounded-xl" />
        ) : (
          <Table aria-busy={isPlaceholderData} className={cn(isPlaceholderData && 'opacity-50')}>
            <TableHeader>
              <TableRow>
                <TableHead>{m.activity()}</TableHead>
                <TableHead className="text-right">{m.type_income()}</TableHead>
                <TableHead className="text-right">{m.type_expense()}</TableHead>
                <TableHead className="text-right">{m.result()}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {activities
                .map((activity) => ({
                  activity,
                  totals: totals.filter(({ activityId }) => activityId === activity.id),
                }))
                .filter(({ activity, totals }) => !activity.isArchived || totals.length > 0)
                .map(({ activity, totals }) => (
                  <ActivityReportRows
                    key={activity.id}
                    activity={activity}
                    totals={totals}
                    categoryNames={categoryNames}
                  />
                ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}

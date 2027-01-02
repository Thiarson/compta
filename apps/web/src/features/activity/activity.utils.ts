import { isIncomeOrExpense, summarizeTransactions } from '@/features/transaction/transaction.utils';
import { m } from '@/paraglide/messages';
import { getLocale } from '@/paraglide/runtime';

import type { ActivityReportResponse, AllActivitiesResponse } from '@compta/contracts';
import type { Activity } from '@/features/activity/activity.hooks';
import type { Transaction } from '@/features/transaction/transaction.hooks';

export const ALL_ACTIVITIES = 'all';

export function toActivityTree(activities: AllActivitiesResponse): Activity[] {
  const sorted = activities.toSorted((a, b) => a.name.localeCompare(b.name, getLocale()));

  return sorted
    .filter((activity) => activity.parentId === null)
    .flatMap((parent) => [
      { ...parent, fullName: parent.name },
      ...sorted
        .filter((activity) => activity.parentId === parent.id)
        .map((child) => ({ ...child, fullName: `${parent.name} / ${child.name}` })),
    ]);
}

// A parent includes its children, as in the report.
export function activityFilter(activities: Activity[], selectedId: string | null) {
  if (selectedId === ALL_ACTIVITIES) return () => true;

  const ids = new Set([
    selectedId,
    ...activities.filter(({ parentId }) => parentId && parentId === selectedId).map(({ id }) => id),
  ]);
  return ({ activityId }: { activityId: string | null }) => ids.has(activityId);
}

// The totals of each activity, then what was recorded without one. The report leaves the latter out,
// so it comes from the transactions of the same period.
export function activityResults(
  activities: Activity[],
  report: ActivityReportResponse,
  transactions: Transaction[],
) {
  const rows = activities
    .map((activity) => ({
      activity,
      lines: report.filter(({ activityId }) => activityId === activity.id),
    }))
    .filter(({ activity, lines }) => !activity.isArchived || lines.length > 0)
    .map((row) => ({ ...row, ...summarizeTransactions(row.lines) }));

  const shared = new Map<string, ActivityReportResponse[number]>();
  for (const transaction of transactions) {
    if (transaction.activityId !== null || !isIncomeOrExpense(transaction)) continue;
    const type = transaction.type as 'income' | 'expense';
    for (const { categoryId, amount } of transaction.lines) {
      const key = `${type}-${categoryId}`;
      const line = shared.get(key);
      if (line) line.amount += amount;
      else shared.set(key, { activityId: '', categoryId, type, amount });
    }
  }
  const sharedLines = [...shared.values()];

  return {
    rows,
    shared: { lines: sharedLines, ...summarizeTransactions(sharedLines) },
    // an activity already includes those that are part of it
    total: summarizeTransactions([
      ...rows.filter(({ activity }) => activity.parentId === null).flatMap(({ lines }) => lines),
      ...sharedLines,
    ]),
  };
}

export const activityName = ({ name, isArchived }: Activity) =>
  isArchived ? m.activity_archived_named({ name }) : name;

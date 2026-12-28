import { fromIsoDate, toIsoDate } from '@/lib/utils';

import type { Period } from '@/features/transaction/transaction.utils';

const periods: Period[] = ['day', 'month', 'year', 'all'];

export type DashboardSearch = {
  date?: string;
  period?: Period;
};

function isIsoDate(value: unknown): value is string {
  return typeof value === 'string' && toIsoDate(fromIsoDate(value)) === value;
}

export function validateDashboardSearch(search: Record<string, unknown>): DashboardSearch {
  return {
    date: isIsoDate(search.date) ? search.date : undefined,
    period: periods.find((period) => period === search.period),
  };
}

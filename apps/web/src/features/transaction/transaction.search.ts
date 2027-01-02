import { fromIsoDate, toIsoDate } from '@/lib/utils';

import type { TypeFilter } from '@/features/transaction/transaction.utils';

const types: TypeFilter[] = ['income', 'expense', 'transfer', 'debt'];
const periods = ['day', 'year', 'all'] as const;

// Nothing is said of the filters that are off.
export type TransactionSearch = {
  q?: string;
  period?: (typeof periods)[number];
  // « 2026-12 », in the year shown when the period is one
  month?: string;
  // « 2026-12-18 », when the period is a day
  day?: string;
  type?: TypeFilter;
  account?: string;
  // an id, or `none` for the transactions without one
  category?: string;
  activity?: string;
};

export const NONE = 'none';

const text = (value: unknown) => (typeof value === 'string' && value ? value : undefined);

export const isDay = (value: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(value) && toIsoDate(fromIsoDate(value)) === value;

export const toMonth = (value: unknown) =>
  typeof value === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(value) ? value : undefined;

export function validateTransactionSearch(search: Record<string, unknown>): TransactionSearch {
  const day = text(search.day);

  return {
    // a number typed in the address bar is read as one
    q: text(typeof search.q === 'number' ? String(search.q) : search.q),
    period: periods.find((period) => period === search.period),
    month: toMonth(search.month),
    day: day && isDay(day) ? day : undefined,
    type: types.find((type) => type === search.type),
    account: text(search.account),
    category: text(search.category),
    activity: text(search.activity),
  };
}

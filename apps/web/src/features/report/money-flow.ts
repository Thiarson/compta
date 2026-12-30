import { eachMonthOfInterval, eachYearOfInterval, endOfYear, startOfYear } from 'date-fns';

import {
  isIncomeOrExpense,
  isInPeriod,
  periodLabel,
  summarizeTransactions,
  type Period,
} from '@/features/transaction/transaction.utils';
import { dateLocale } from '@/lib/dates';
import { fromIsoDate } from '@/lib/utils';

import type { Transaction } from '@/features/transaction/transaction.hooks';

// More columns than this would be too thin to read.
const MAX_YEARS = 12;

const shortMonthFormatter = new Intl.DateTimeFormat(dateLocale, { month: 'short' });

// `label` fits under a column, `name` says the whole date.
export type FlowBucket = { label: string; name: string; income: number; expense: number };

// A year is split by month, all time by year. Empty when there is nothing to compare.
export function moneyFlow(transactions: Transaction[], period: Period, date: Date): FlowBucket[] {
  if (period === 'month') return [];

  const counted = transactions.filter(
    (transaction) => isIncomeOrExpense(transaction) && isInPeriod(transaction.date, period, date),
  );
  if (counted.length === 0) return [];

  const sliceTotals = (slice: Exclude<Period, 'all'>, start: Date) => {
    const { income, expense } = summarizeTransactions(
      counted.filter((transaction) => isInPeriod(transaction.date, slice, start)),
    );
    return { income, expense };
  };

  if (period === 'year') {
    return eachMonthOfInterval({ start: startOfYear(date), end: endOfYear(date) }).map((start) => ({
      label: shortMonthFormatter.format(start),
      name: periodLabel('month', start),
      ...sliceTotals('month', start),
    }));
  }

  const dates = counted.map((transaction) => transaction.date).sort();
  const years = eachYearOfInterval({
    start: fromIsoDate(dates[0]),
    end: fromIsoDate(dates[dates.length - 1]),
  });
  if (years.length < 2) return [];

  return years.slice(-MAX_YEARS).map((start) => {
    const label = periodLabel('year', start);
    return { label, name: label, ...sliceTotals('year', start) };
  });
}

export function axisTicks(values: number[]) {
  const highest = Math.max(0, ...values);
  if (highest === 0) return [0, 1];

  const roughStep = highest / 4;
  const magnitude = 10 ** Math.floor(Math.log10(roughStep));
  const step = ([1, 2, 2.5, 5].find((n) => n * magnitude >= roughStep) ?? 10) * magnitude;
  return Array.from({ length: Math.ceil(highest / step) + 1 }, (_, index) => index * step);
}

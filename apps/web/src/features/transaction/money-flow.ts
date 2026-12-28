import {
  eachMonthOfInterval,
  eachWeekOfInterval,
  eachYearOfInterval,
  endOfMonth,
  endOfWeek,
  endOfYear,
  max,
  min,
  startOfMonth,
  startOfYear,
} from 'date-fns';

import {
  periodLabel,
  signedAmount,
  summarizeTransactions,
} from '@/features/transaction/transaction.utils';
import { fromIsoDate, toIsoDate } from '@/lib/utils';
import { getLocale } from '@/paraglide/runtime';

import type { Transaction } from '@/features/transaction/transaction.hooks';
import type { Period } from '@/features/transaction/transaction.utils';

// More columns than this would be too thin to read on a phone.
const MAX_YEARS = 12;

// the same first day as the calendar
const weekOptions = { weekStartsOn: getLocale() === 'fr' ? 1 : 0 } as const;

const dayFormatter = new Intl.DateTimeFormat(getLocale(), { day: 'numeric' });
const dayAndMonthFormatter = new Intl.DateTimeFormat(getLocale(), {
  day: 'numeric',
  month: 'long',
});
const shortMonthFormatter = new Intl.DateTimeFormat(getLocale(), { month: 'short' });
const narrowMonthFormatter = new Intl.DateTimeFormat(getLocale(), { month: 'narrow' });

// `label` fits under a column, `narrowLabel` too on a phone, and `name` says the whole date.
type Slice = { start: Date; end: Date; label: string; narrowLabel?: string; name: string };

export type FlowBucket = Slice & {
  income: number;
  expense: number;
  // held at the end of the bucket; null when nothing is known about it yet
  balance: number | null;
};

function slicePeriod(period: Period, date: Date, first: Date, last: Date): Slice[] {
  switch (period) {
    case 'day':
      return [];
    case 'month': {
      const month = { start: startOfMonth(date), end: endOfMonth(date) };
      return eachWeekOfInterval(month, weekOptions).map((week) => {
        const start = max([week, month.start]);
        const end = min([endOfWeek(week, weekOptions), month.end]);
        return {
          start,
          end,
          label: dayFormatter.formatRange(start, end),
          name: dayAndMonthFormatter.formatRange(start, end),
        };
      });
    }
    case 'year':
      return eachMonthOfInterval({ start: startOfYear(date), end: endOfYear(date) }).map(
        (start) => ({
          start,
          end: endOfMonth(start),
          label: shortMonthFormatter.format(start),
          narrowLabel: narrowMonthFormatter.format(start),
          name: periodLabel('month', start),
        }),
      );
    case 'all':
      return eachYearOfInterval({ start: first, end: last })
        .slice(-MAX_YEARS)
        .map((start) => {
          const label = periodLabel('year', start);
          return { start, end: endOfYear(start), label, name: label };
        });
  }
}

// A month is split by week, a year by month, all time by year. Empty when there is nothing to
// compare: a single column, or no transaction in the period.
export function moneyFlow(
  transactions: Transaction[],
  accountId: string,
  period: Period,
  date: Date,
): FlowBucket[] {
  if (transactions.length === 0) return [];

  const dates = transactions.map((transaction) => transaction.date).sort();
  const first = dates[0];
  const last = [toIsoDate(new Date()), dates[dates.length - 1]].sort()[1];
  const slices = slicePeriod(period, date, fromIsoDate(first), fromIsoDate(last));
  if (slices.length < 2) return [];

  const periodStart = toIsoDate(slices[0].start);
  const periodEnd = toIsoDate(slices[slices.length - 1].end);
  if (!dates.some((day) => day >= periodStart && day <= periodEnd)) return [];

  return slices.map((slice) => {
    const [start, end] = [toIsoDate(slice.start), toIsoDate(slice.end)];
    const untilEnd = transactions.filter((transaction) => transaction.date <= end);
    const { income, expense } = summarizeTransactions(
      untilEnd.filter((transaction) => transaction.date >= start),
    );
    const balance = untilEnd.reduce(
      (total, transaction) => total + signedAmount(transaction, accountId),
      0,
    );
    return { ...slice, income, expense, balance: start > last ? null : balance };
  });
}

// Round values for the axis, always including zero, lowest first.
export function axisTicks(values: number[]) {
  const highest = Math.max(0, ...values);
  const lowest = Math.min(0, ...values);
  // such as the income and expense of a period with nothing but transfers
  if (highest === lowest) return [0, 1];

  const roughStep = (highest - lowest) / 4;
  const magnitude = 10 ** Math.floor(Math.log10(roughStep));
  const step = ([1, 2, 2.5, 5].find((n) => n * magnitude >= roughStep) ?? 10) * magnitude;
  const from = Math.floor(lowest / step);
  const to = Math.ceil(highest / step);
  return Array.from({ length: to - from + 1 }, (_, index) => (from + index) * step);
}

import { nextDueDate } from '@compta/contracts';
import { addDays, addMonths, startOfMonth } from 'date-fns';

import { fromIsoDate, toIsoDate } from '@/lib/utils';
import { m } from '@/paraglide/messages';
import { getLocale } from '@/paraglide/runtime';

import type { Repeat } from '@compta/contracts';
import type { ScheduledPayment } from '@/features/scheduled-payment/scheduled-payment.hooks';

export const ESTIMATED_MONTHS = 12;

// One date on which a payment is due. Only its next one can be paid.
export type Due = { payment: ScheduledPayment; date: string; isNext: boolean };

export const repeatLabels: Record<Repeat, () => string> = {
  once: m.repeat_once,
  monthly: m.repeat_monthly,
  quarterly: m.repeat_quarterly,
  yearly: m.repeat_yearly,
};

// The next date of each payment, then those that follow it up to the given month.
function listDues(payments: ScheduledPayment[], lastMonth: string): Due[] {
  return payments
    .flatMap((payment) => {
      const dues = [{ payment, date: payment.dueDate, isNext: true }];
      let date = nextDueDate(payment);
      while (date && date.slice(0, 7) <= lastMonth) {
        dues.push({ payment, date, isNext: false });
        date = nextDueDate({ ...payment, dueDate: date });
      }
      return dues;
    })
    .toSorted((a, b) => a.date.localeCompare(b.date));
}

export function groupDues(payments: ScheduledPayment[], today: Date) {
  const isoToday = toIsoDate(today);
  const in30Days = toIsoDate(addDays(today, 30));
  const months = Array.from({ length: ESTIMATED_MONTHS }, (_, i) =>
    toIsoDate(addMonths(startOfMonth(today), i)).slice(0, 7),
  );
  const all = listDues(payments, months[ESTIMATED_MONTHS - 1]);

  return {
    all,
    late: all.filter(({ date }) => date < isoToday),
    soon: all.filter(({ date }) => date >= isoToday && date <= in30Days),
    later: all.filter(({ date, isNext }) => date > in30Days && isNext),
    // a late payment is still to be paid, so it counts in the current month
    months: months.map((month, i) => ({
      month,
      dues: all.filter(({ date }) =>
        i === 0 ? date.slice(0, 7) <= month : date.slice(0, 7) === month,
      ),
    })),
  };
}

export function totalOf(dues: Due[]) {
  return {
    amount: dues.reduce((sum, { payment }) => sum + payment.amount, 0),
    isApproximate: dues.some(({ payment }) => payment.isApproximate),
  };
}

const shortFormatter = new Intl.DateTimeFormat(getLocale(), { day: 'numeric', month: 'short' });
const shortWithYearFormatter = new Intl.DateTimeFormat(getLocale(), {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

export function shortDate(isoDate: string) {
  const date = fromIsoDate(isoDate);
  const isThisYear = date.getFullYear() === new Date().getFullYear();
  return (isThisYear ? shortFormatter : shortWithYearFormatter).format(date);
}

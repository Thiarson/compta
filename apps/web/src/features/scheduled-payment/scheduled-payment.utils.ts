import { nextDueDate } from '@compta/contracts';
import { addDays, addMonths, startOfMonth } from 'date-fns';

import { isOwedToMe, remainingOf } from '@/features/debt/debt.utils';
import { fromIsoDate, toIsoDate } from '@/lib/utils';
import { m } from '@/paraglide/messages';
import { getLocale } from '@/paraglide/runtime';

import type { Repeat } from '@compta/contracts';
import type { Debt } from '@/features/debt/debt.hooks';
import type { ScheduledPayment } from '@/features/scheduled-payment/scheduled-payment.hooks';

export const ESTIMATED_MONTHS = 12;

// One date on which a payment or a debt is due. Only its next one can be paid.
export type Due = {
  name: string;
  amount: number;
  isApproximate: boolean;
  date: string;
  isNext: boolean;
} & ({ payment: ScheduledPayment; debt?: undefined } | { debt: Debt; payment?: undefined });

export const dueKey = ({ payment, debt, date }: Due) => `${(payment ?? debt).id}-${date}`;

export const repeatLabels: Record<Repeat, () => string> = {
  once: m.repeat_once,
  monthly: m.repeat_monthly,
  quarterly: m.repeat_quarterly,
  yearly: m.repeat_yearly,
};

// The next date of each payment, then those that follow it up to the given month.
function listPaymentDues(payments: ScheduledPayment[], lastMonth: string): Due[] {
  return payments.flatMap((payment) => {
    const { name, amount, isApproximate } = payment;
    const due = { payment, name, amount, isApproximate };
    const dues = [{ ...due, date: payment.dueDate, isNext: true }];
    let date = nextDueDate(payment);
    while (date && date.slice(0, 7) <= lastMonth) {
      dues.push({ ...due, date, isNext: false });
      date = nextDueDate({ ...payment, dueDate: date });
    }
    return dues;
  });
}

// What is still to pay in a month. As in the estimate, a late payment counts in the current one.
export function listMonthDues(payments: ScheduledPayment[], month: string, currentMonth: string) {
  if (month < currentMonth) return [];

  return listPaymentDues(payments, month).filter(({ date }) => {
    const dueMonth = date.slice(0, 7);
    return dueMonth === month || (month === currentMonth && dueMonth < month);
  });
}

function listDebtDues(debts: Debt[]): Due[] {
  return debts.flatMap((debt) =>
    debt.dueDate && !isOwedToMe(debt) && remainingOf(debt) > 0
      ? {
          debt,
          name: debt.name,
          amount: remainingOf(debt),
          isApproximate: false,
          date: debt.dueDate,
          isNext: true,
        }
      : [],
  );
}

export function groupDues(payments: ScheduledPayment[], debts: Debt[], today: Date) {
  const isoToday = toIsoDate(today);
  const in30Days = toIsoDate(addDays(today, 30));
  const months = Array.from({ length: ESTIMATED_MONTHS }, (_, i) =>
    toIsoDate(addMonths(startOfMonth(today), i)).slice(0, 7),
  );
  const all = [
    ...listPaymentDues(payments, months[ESTIMATED_MONTHS - 1]),
    ...listDebtDues(debts),
  ].toSorted((a, b) => a.date.localeCompare(b.date));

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
    amount: dues.reduce((sum, { amount }) => sum + amount, 0),
    isApproximate: dues.some(({ isApproximate }) => isApproximate),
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

import { describe, expect, it } from 'vitest';

import { groupDues, totalOf } from '@/features/scheduled-payment/scheduled-payment.utils';

import type { Debt } from '@/features/debt/debt.hooks';
import type { ScheduledPayment } from '@/features/scheduled-payment/scheduled-payment.hooks';

function aPayment(dueDate: string, overrides: Partial<ScheduledPayment> = {}): ScheduledPayment {
  return {
    id: 'p1',
    name: 'Rent',
    amount: 100,
    isApproximate: false,
    repeat: 'monthly',
    dueDate,
    dueDay: Number(dueDate.slice(8)),
    categoryId: null,
    activityId: null,
    ...overrides,
  };
}

const today = new Date(2027, 11, 15);
const group = (...payments: ScheduledPayment[]) => groupDues(payments, [], today);
const datesOf = (dues: { date: string }[]) => dues.map(({ date }) => date);
const estimate = (...payments: ScheduledPayment[]) =>
  group(...payments)
    .months.filter(({ dues }) => dues.length > 0)
    .map(({ month, dues }) => [month, datesOf(dues)]);

describe('yearly estimate', () => {
  it('covers this month and the next 11', () => {
    const { months } = group();

    expect(months).toHaveLength(12);
    expect(months[0].month).toBe('2027-12');
    expect(months[11].month).toBe('2028-11');
  });

  it('keeps a payment on the last day of each month', () => {
    expect(datesOf(group(aPayment('2027-12-31')).months.flatMap(({ dues }) => dues))).toEqual([
      '2027-12-31',
      '2028-01-31',
      '2028-02-29',
      '2028-03-31',
      '2028-04-30',
      '2028-05-31',
      '2028-06-30',
      '2028-07-31',
      '2028-08-31',
      '2028-09-30',
      '2028-10-31',
      '2028-11-30',
    ]);
  });

  it('goes back to 29 February when the year has one', () => {
    const payment = aPayment('2027-02-28', { repeat: 'yearly', dueDay: 29 });

    expect(estimate(payment)).toEqual([
      ['2027-12', ['2027-02-28']],
      ['2028-02', ['2028-02-29']],
    ]);
  });

  it('counts every late date in the current month', () => {
    const [current, next] = group(aPayment('2027-10-05')).months;

    expect(datesOf(current.dues)).toEqual(['2027-10-05', '2027-11-05', '2027-12-05']);
    expect(datesOf(next.dues)).toEqual(['2028-01-05']);
  });

  it('counts a one-time payment once, and not beyond the 12 months', () => {
    const once = { repeat: 'once' } as const;

    expect(estimate(aPayment('2028-11-30', once))).toEqual([['2028-11', ['2028-11-30']]]);
    expect(estimate(aPayment('2028-12-01', once))).toEqual([]);
  });

  it('repeats a quarterly payment every three months', () => {
    expect(
      estimate(aPayment('2028-01-10', { repeat: 'quarterly' })).map(([month]) => month),
    ).toEqual(['2028-01', '2028-04', '2028-07', '2028-10']);
  });
});

describe('groupDues', () => {
  it('separates late, this week, within 30 days and later payments', () => {
    // the 15th is a Wednesday, and the 19th the Sunday that ends the week
    const dates = [
      '2027-12-14',
      '2027-12-15',
      '2027-12-19',
      '2027-12-20',
      '2028-01-14',
      '2028-01-15',
    ];
    const payments = dates.map((date, i) => aPayment(date, { id: `p${i}`, repeat: 'once' }));

    const { late, thisWeek, laterSoon, within30Days, later } = group(...payments);

    expect(datesOf(late)).toEqual(dates.slice(0, 1));
    expect(datesOf(thisWeek)).toEqual(dates.slice(1, 3));
    expect(datesOf(laterSoon)).toEqual(dates.slice(3, 5));
    expect(datesOf(within30Days)).toEqual(dates.slice(0, 5));
    expect(datesOf(later)).toEqual(dates.slice(5));
  });

  it('only lets the earliest date be paid', () => {
    const { within30Days, later } = group(aPayment('2027-11-05'));

    expect(within30Days.map(({ date, isNext }) => [date, isNext])).toEqual([
      ['2027-11-05', true],
      ['2027-12-05', false],
      ['2028-01-05', false],
    ]);
    expect(later).toEqual([]);
  });
});

describe('debts', () => {
  const aDebt = (overrides: Partial<Debt> = {}): Debt => ({
    id: 'd1',
    kind: 'borrowed',
    name: 'Rakoto',
    amount: 100,
    date: '2027-01-01',
    accountId: null,
    activityId: null,
    dueDate: '2028-03-10',
    note: null,
    repayments: [],
    ...overrides,
  });
  const repaid = (amount: number) => [
    { id: 'r1', accountId: 'a1', amount, interest: 5, date: '2027-02-01' },
  ];

  it('counts what is left of a debt once in the estimate', () => {
    const { all, months } = groupDues([], [aDebt({ repayments: repaid(40) })], today);

    expect(all).toMatchObject([{ name: 'Rakoto', amount: 60, date: '2028-03-10', isNext: true }]);
    expect(totalOf(months.flatMap(({ dues }) => dues)).amount).toBe(60);
  });

  it('is late, and counts in the current month, once its due date has passed', () => {
    const { late, months } = groupDues([], [aDebt({ dueDate: '2027-11-01' })], today);

    expect(datesOf(late)).toEqual(['2027-11-01']);
    expect(datesOf(months[0].dues)).toEqual(['2027-11-01']);
  });

  it('leaves out what is owed to me, repaid, or without a due date', () => {
    const debts = [
      aDebt({ kind: 'lent' }),
      aDebt({ repayments: repaid(100) }),
      aDebt({ dueDate: null }),
    ];

    expect(groupDues([], debts, today).all).toEqual([]);
  });
});

describe('totalOf', () => {
  it('is approximate as soon as one amount is', () => {
    const exact = aPayment('2027-12-20', { repeat: 'once' });
    const approximate = { ...exact, id: 'p2', amount: 30, isApproximate: true };

    expect(totalOf(group(exact).within30Days)).toEqual({ amount: 100, isApproximate: false });
    expect(totalOf(group(exact, approximate).within30Days)).toEqual({
      amount: 130,
      isApproximate: true,
    });
  });
});

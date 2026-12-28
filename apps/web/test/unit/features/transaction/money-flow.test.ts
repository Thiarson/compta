import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { axisTicks, moneyFlow } from '@/features/transaction/money-flow';

import type { Transaction } from '@/features/transaction/transaction.hooks';
import type { Period } from '@/features/transaction/transaction.utils';

const tx = (
  type: Transaction['type'],
  amount: number,
  date: string,
  overrides: Partial<Transaction> = {},
): Transaction => ({
  id: `${type}-${amount}-${date}`,
  accountId: 'a1',
  categoryId: null,
  activityId: null,
  type,
  amount,
  description: null,
  date,
  createdAt: '2025-06-01T00:00:00.000Z',
  ...overrides,
});

const flowOf = (transactions: Transaction[], period: Period) =>
  moneyFlow(transactions, 'a1', period, new Date(2025, 5, 15));

// Date ranges use thin spaces around the dash.
const plain = (text: string) => text.replace(/\s/g, '');

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2025, 5, 15, 12, 0));
});
afterEach(() => vi.useRealTimers());

describe('moneyFlow', () => {
  it('splits a month by calendar week, kept inside the month', () => {
    const flow = flowOf(
      [
        tx('income', 1000, '2025-05-31'),
        tx('income', 500, '2025-06-01'),
        tx('expense', 200, '2025-06-07'),
        tx('expense', 50, '2025-06-08'),
      ],
      'month',
    );

    expect(flow.map(({ label }) => plain(label))).toEqual([
      '1–7',
      '8–14',
      '15–21',
      '22–28',
      '29–30',
    ]);
    expect(plain(flow[0].name)).toBe('June1–7');
    expect(flow[0]).toMatchObject({ income: 500, expense: 200 });
    expect(flow[1]).toMatchObject({ income: 0, expense: 50 });
  });

  it('carries the balance over from before the period, and stops it after today', () => {
    const flow = flowOf(
      [tx('income', 1000, '2025-05-31'), tx('expense', 200, '2025-06-07')],
      'month',
    );

    expect(flow.map(({ balance }) => balance)).toEqual([800, 800, 800, null, null]);
  });

  it('counts openings, transfers and debts in the balance only', () => {
    const flow = flowOf(
      [
        tx('opening', 1000, '2025-06-01'),
        tx('transfer', 300, '2025-06-02', { toAccountId: 'a2' }),
        tx('transfer', 50, '2025-06-03', { accountId: 'a2', toAccountId: 'a1' }),
        tx('debt', -100, '2025-06-04'),
      ],
      'month',
    );

    expect(flow[0]).toMatchObject({ income: 0, expense: 0, balance: 650 });
  });

  it('continues the balance up to a transaction dated in the future', () => {
    const flow = flowOf([tx('income', 100, '2025-08-02')], 'year');

    expect(flow[7]).toMatchObject({ name: 'August 2025', income: 100, balance: 100 });
    expect(flow[8].balance).toBeNull();
  });

  it('splits a year by month and all time by year, without skipping empty ones', () => {
    const transactions = [tx('income', 100, '2023-12-31'), tx('expense', 30, '2025-01-01')];

    expect(flowOf(transactions, 'year')).toHaveLength(12);
    expect(flowOf(transactions, 'all').map(({ label, balance }) => [label, balance])).toEqual([
      ['2023', 100],
      ['2024', 100],
      ['2025', 70],
    ]);
  });

  it.each<[string, Period, Transaction[]]>([
    ['a single day', 'day', [tx('income', 100, '2025-06-15')]],
    ['all time within one year', 'all', [tx('income', 100, '2025-06-15')]],
    ['a month without transactions', 'month', [tx('income', 100, '2025-05-15')]],
    ['no transactions', 'year', []],
  ])('has nothing to compare for %s', (_name, period, transactions) => {
    expect(flowOf(transactions, period)).toEqual([]);
  });
});

describe('axisTicks', () => {
  it('uses round steps that cover the values from zero', () => {
    expect(axisTicks([10_000, 3_500])).toEqual([0, 2_500, 5_000, 7_500, 10_000]);
  });

  it('goes below zero for a negative balance', () => {
    expect(axisTicks([-500, 1_200])).toEqual([-500, 0, 500, 1_000, 1_500]);
  });

  it('still has a scale when every value is zero', () => {
    expect(axisTicks([0, 0])).toEqual([0, 1]);
  });
});

import { describe, expect, it } from 'vitest';

import { axisTicks, moneyFlow } from '@/features/report/money-flow';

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
  lines: [{ categoryId: null, amount, description: null }],
  activityId: null,
  type,
  amount,
  description: null,
  date,
  createdAt: '2025-06-01T00:00:00.000Z',
  ...overrides,
});

const flowOf = (transactions: Transaction[], period: Period) =>
  moneyFlow(transactions, period, new Date(2025, 5, 15));

describe('moneyFlow', () => {
  it('splits a year by month', () => {
    const flow = flowOf(
      [
        tx('income', 1000, '2024-06-30'),
        tx('income', 500, '2025-06-01'),
        tx('expense', 200, '2025-06-30'),
        tx('expense', 50, '2025-07-01'),
      ],
      'year',
    );

    expect(flow).toHaveLength(12);
    expect(flow[5]).toEqual({ label: 'Jun', name: 'June 2025', income: 500, expense: 200 });
    expect(flow[6]).toMatchObject({ income: 0, expense: 50 });
  });

  it('splits all time by year, without skipping empty ones', () => {
    const flow = flowOf([tx('income', 100, '2023-12-31'), tx('expense', 30, '2025-01-01')], 'all');

    expect(flow.map(({ label, income, expense }) => [label, income, expense])).toEqual([
      ['2023', 100, 0],
      ['2024', 0, 0],
      ['2025', 0, 30],
    ]);
  });

  it('leaves openings, transfers and debts out', () => {
    const flow = flowOf(
      [
        tx('income', 10, '2025-06-01'),
        tx('opening', 1000, '2025-06-01'),
        tx('transfer', 300, '2025-06-02', { toAccountId: 'a2' }),
        tx('debt', -100, '2025-06-04'),
      ],
      'year',
    );

    expect(flow[5]).toMatchObject({ income: 10, expense: 0 });
  });

  it.each<[string, Period, Transaction[]]>([
    ['all time within one year', 'all', [tx('income', 100, '2025-06-15')]],
    ['a single month', 'month', [tx('income', 100, '2025-06-15')]],
    ['no transactions', 'year', []],
  ])('has nothing to compare for %s', (_name, period, transactions) => {
    expect(flowOf(transactions, period)).toEqual([]);
  });
});

describe('axisTicks', () => {
  it('uses round steps that cover the values from zero', () => {
    expect(axisTicks([10_000, 3_500])).toEqual([0, 2_500, 5_000, 7_500, 10_000]);
  });

  it('still has a scale when every value is zero', () => {
    expect(axisTicks([0, 0])).toEqual([0, 1]);
  });
});

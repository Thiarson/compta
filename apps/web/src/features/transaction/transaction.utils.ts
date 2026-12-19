import { isSameDay } from '@/lib/utils';

import type { Transaction } from '@/features/transaction/transaction.hooks';

const dayLabelFormatter = new Intl.DateTimeFormat('en-US', {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
});

export function summarizeTransactions(transactions: Transaction[]) {
  let income = 0;
  let expense = 0;
  for (const transaction of transactions) {
    if (transaction.type === 'income') income += transaction.amount;
    else expense += transaction.amount;
  }
  return { income, expense, balance: income - expense };
}

// The texts for the list of one day's transactions.
export function describeDay(date: Date) {
  if (isSameDay(date, new Date())) {
    return {
      title: 'Today',
      description: 'Income and expenses recorded today.',
      emptyMessage: 'No transactions recorded today yet.',
    };
  }

  const label = dayLabelFormatter.format(date);
  return {
    title: label,
    description: `Income and expenses recorded on ${label}.`,
    emptyMessage: 'No transactions recorded on this day.',
  };
}

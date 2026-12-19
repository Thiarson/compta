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

// Only the given accounts count: the cache keeps a deleted account's transactions until a refetch.
export function balanceOf(accounts: { id: string }[], transactions: Transaction[]) {
  const ids = new Set(accounts.map((account) => account.id));
  return summarizeTransactions(transactions.filter((t) => ids.has(t.accountId))).balance;
}

const normalize = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();

// Matches the description (ignoring case and accents) or, for a number, the amount.
export function searchTransactions(transactions: Transaction[], query: string) {
  const text = normalize(query);
  if (!text) return [];

  const digits = text.replace(/\s/g, '');
  const isNumber = /^\d+$/.test(digits);

  return transactions.filter(
    (transaction) =>
      normalize(transaction.description ?? '').includes(text) ||
      (isNumber && String(transaction.amount).includes(digits)),
  );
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

import { addDays, addMonths, addYears } from 'date-fns';

import { fromIsoDate, isSameDay, toIsoDate } from '@/lib/utils';

import type { Transaction, TransactionType } from '@/features/transaction/transaction.hooks';

export type Period = 'day' | 'month' | 'year' | 'all';
export type TypeFilter = TransactionType | 'all';

const dayFormatter = new Intl.DateTimeFormat('en-US', {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
});
const dayWithYearFormatter = new Intl.DateTimeFormat('en-US', {
  weekday: 'long',
  year: 'numeric',
  month: 'long',
  day: 'numeric',
});
const monthFormatter = new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'long' });

const isoPrefixLength: Record<Period, number> = { day: 10, month: 7, year: 4, all: 0 };

export function isInPeriod(isoDate: string, period: Period, date: Date) {
  return isoDate.startsWith(toIsoDate(date).slice(0, isoPrefixLength[period]));
}

export function shiftDate(date: Date, period: Exclude<Period, 'all'>, step: 1 | -1) {
  const add = { day: addDays, month: addMonths, year: addYears }[period];
  return add(date, step);
}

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

export function periodLabel(period: Period, date: Date) {
  if (period === 'all') return 'All time';
  if (period === 'year') return String(date.getFullYear());
  if (period === 'month') return monthFormatter.format(date);
  if (isSameDay(date, new Date())) return 'Today';

  const isThisYear = date.getFullYear() === new Date().getFullYear();
  return (isThisYear ? dayFormatter : dayWithYearFormatter).format(date);
}

const typeNouns: Record<TypeFilter, [one: string, many: string]> = {
  all: ['transaction', 'transactions'],
  income: ['income', 'incomes'],
  expense: ['expense', 'expenses'],
};

export function describeCount(count: number, type: TypeFilter) {
  return `${count.toLocaleString('en-US')} ${typeNouns[type][count === 1 ? 0 : 1]}`;
}

export function emptyMessage(period: Period, date: Date, type: TypeFilter) {
  const none = `No ${type === 'income' ? 'income' : typeNouns[type][1]} recorded`;
  if (period === 'all') return `${none} yet.`;

  if (isInPeriod(toIsoDate(new Date()), period, date)) {
    return `${none} ${period === 'day' ? 'today' : `this ${period}`} yet.`;
  }
  return `${none} ${period === 'day' ? 'on' : 'in'} this ${period}.`;
}

export type TransactionGroup = { key: string; label?: string; transactions: Transaction[] };

// A month is split by day, longer periods by month. Expects the list sorted by date.
export function groupTransactions(transactions: Transaction[], period: Period) {
  if (period === 'day') return [{ key: 'day', transactions }] as TransactionGroup[];

  const groups: TransactionGroup[] = [];
  for (const transaction of transactions) {
    const key = transaction.date.slice(0, period === 'month' ? 10 : 7);
    let group = groups.at(-1);
    if (group?.key !== key) {
      const formatter = period === 'month' ? dayFormatter : monthFormatter;
      group = { key, label: formatter.format(fromIsoDate(transaction.date)), transactions: [] };
      groups.push(group);
    }
    group.transactions.push(transaction);
  }
  return groups;
}

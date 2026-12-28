import { addDays, addMonths, addYears } from 'date-fns';

import { fromIsoDate, isSameDay, toIsoDate } from '@/lib/utils';
import { m } from '@/paraglide/messages';
import { getLocale } from '@/paraglide/runtime';

import type {
  EditableTransaction,
  Transaction,
  TransactionType,
} from '@/features/transaction/transaction.hooks';

export type Period = 'day' | 'month' | 'year' | 'all';
export type TypeFilter = TransactionType | 'all';

const dayFormatter = new Intl.DateTimeFormat(getLocale(), {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
});
const dayWithYearFormatter = new Intl.DateTimeFormat(getLocale(), {
  weekday: 'long',
  year: 'numeric',
  month: 'long',
  day: 'numeric',
});
const monthFormatter = new Intl.DateTimeFormat(getLocale(), { year: 'numeric', month: 'long' });

const isoPrefixLength: Record<Period, number> = { day: 10, month: 7, year: 4, all: 0 };

export function toIsoPeriod(period: Period, date: Date) {
  return toIsoDate(date).slice(0, isoPrefixLength[period]);
}

export function isInPeriod(isoDate: string, period: Period, date: Date) {
  return isoDate.startsWith(toIsoPeriod(period, date));
}

export function shiftDate(date: Date, period: Exclude<Period, 'all'>, step: 1 | -1) {
  const add = { day: addDays, month: addMonths, year: addYears }[period];
  return add(date, step);
}

// Opening balances are neither income nor expense.
export function isIncomeOrExpense({ type }: Pick<Transaction, 'type'>) {
  return type === 'income' || type === 'expense';
}

export function summarizeTransactions(transactions: Pick<Transaction, 'type' | 'amount'>[]) {
  let income = 0;
  let expense = 0;
  for (const transaction of transactions) {
    if (transaction.type === 'income') income += transaction.amount;
    if (transaction.type === 'expense') expense += transaction.amount;
  }
  return { income, expense, balance: income - expense };
}

// Only the given accounts count: the cache keeps a deleted account's transactions until a refetch.
export function balanceOf(accounts: { id: string }[], transactions: Transaction[]) {
  const ids = new Set(accounts.map((account) => account.id));
  return transactions
    .filter((t) => ids.has(t.accountId))
    .reduce((total, t) => total + signedAmount(t), 0);
}

export function signedAmount({ type, amount }: Transaction) {
  return type === 'expense' ? -amount : amount;
}

export function transactionTitle({ type, description }: Transaction) {
  return type === 'opening' ? m.opening_balance() : (description ?? '');
}

// An opening balance is changed with its account.
export function isEditable(transaction: Transaction): transaction is EditableTransaction {
  return isIncomeOrExpense(transaction);
}

const normalize = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();

export function searchTransactions(transactions: Transaction[], query: string) {
  const text = normalize(query);
  if (!text) return [];

  const digits = text.replace(/\s/g, '');
  const isNumber = /^\d+$/.test(digits);

  return transactions.filter(
    (transaction) =>
      normalize(transactionTitle(transaction)).includes(text) ||
      (isNumber && String(transaction.amount).includes(digits)),
  );
}

// French dates start in lower case (« lundi 15 juin »), but these are used as headings.
const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export function periodLabel(period: Period, date: Date) {
  if (period === 'all') return m.period_all();
  if (period === 'year') return String(date.getFullYear());
  if (period === 'month') return capitalize(monthFormatter.format(date));
  if (isSameDay(date, new Date())) return m.today();

  const isThisYear = date.getFullYear() === new Date().getFullYear();
  return capitalize((isThisYear ? dayFormatter : dayWithYearFormatter).format(date));
}

export function describeCount(count: number, type: TypeFilter) {
  return m.transaction_count({ count, type });
}

export function emptyMessage(period: Period, date: Date, type: TypeFilter) {
  if (period === 'all') return m.none_ever({ type });

  const isCurrent = isInPeriod(toIsoDate(new Date()), period, date);
  const messages = isCurrent
    ? { day: m.none_today, month: m.none_this_month, year: m.none_this_year }
    : { day: m.none_on_day, month: m.none_in_month, year: m.none_in_year };
  return messages[period]({ type });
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
      group = {
        key,
        label: capitalize(formatter.format(fromIsoDate(transaction.date))),
        transactions: [],
      };
      groups.push(group);
    }
    group.transactions.push(transaction);
  }
  return groups;
}

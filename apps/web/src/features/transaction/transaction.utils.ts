import { addDays, addMonths, addYears } from 'date-fns';

import { formatMonth } from '@/lib/dates';
import { formatCurrency, toIsoDate } from '@/lib/utils';
import { m } from '@/paraglide/messages';

import type { Account } from '@/features/account/account.hooks';
import type { Category } from '@/features/category/category.hooks';
import type {
  EditableTransaction,
  Transaction,
  TransactionFormType,
} from '@/features/transaction/transaction.hooks';

export type Period = 'month' | 'year' | 'all';
export type PeriodWithDay = Period | 'day';
export type TypeFilter = TransactionFormType | 'debt' | 'all';

const isoPrefixLength: Record<PeriodWithDay, number> = { day: 10, month: 7, year: 4, all: 0 };

export function toIsoPeriod(period: PeriodWithDay, date: Date) {
  return toIsoDate(date).slice(0, isoPrefixLength[period]);
}

export function isInPeriod(isoDate: string, period: PeriodWithDay, date: Date) {
  return isoDate.startsWith(toIsoPeriod(period, date));
}

const shifts = { day: addDays, month: addMonths, year: addYears };

export function shiftDate(date: Date, period: Exclude<PeriodWithDay, 'all'>, step: 1 | -1) {
  return shifts[period](date, step);
}

export function periodLabel(period: Period, date: Date) {
  if (period === 'all') return m.period_all();
  return period === 'year' ? String(date.getFullYear()) : formatMonth(date);
}

// Opening balances, transfers and debts are neither income nor expense.
export function isIncomeOrExpense({ type }: Pick<Transaction, 'type'>) {
  return type === 'income' || type === 'expense';
}

// The interest paid on a debt is an expense, but belongs with the debt too. So do transfer fees.
export function isOfType({ type, debtId, isTransferFee }: Transaction, filter: TypeFilter) {
  if (filter === 'transfer' && isTransferFee) return true;
  if (filter === 'debt') return type === 'debt' || debtId !== undefined;
  return filter === 'all' || type === filter;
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
  return accounts
    .flatMap(({ id }) =>
      transactions.filter((t) => isInAccount(t, id)).map((t) => signedAmount(t, id)),
    )
    .reduce((total, amount) => total + amount, 0);
}

export function isInAccount({ accountId, toAccountId }: Transaction, id: string) {
  return accountId === id || toAccountId === id;
}

export function signedAmount({ type, toAccountId, amount }: Transaction, accountId: string) {
  const isMoneyOut = type === 'expense' || (type === 'transfer' && toAccountId !== accountId);
  return isMoneyOut ? -amount : amount;
}

export function transactionTitle({ type, description, isTransferFee, lines }: Transaction) {
  if (type === 'opening') return m.opening_balance();
  if (!isTransferFee) return description ?? '';

  const fees = lines.map((line) => line.description).filter(Boolean);
  return [description, fees.join(', ')].filter(Boolean).join(': ');
}

const categoryName = (categories: Category[], categoryId: string | null) =>
  categories.find(({ id }) => id === categoryId)?.name;

export function categoryNames(transaction: Transaction, categories: Category[]) {
  if (!isIncomeOrExpense(transaction)) return [];
  const { lines } = transaction;
  return [...new Set(lines.map(({ categoryId }) => categoryName(categories, categoryId)))];
}

export function extraLinesLabel(transaction: Transaction, categories: Category[]) {
  const { lines, isTransferFee } = transaction;
  if (!isIncomeOrExpense(transaction) || isTransferFee || lines.length < 2) return null;

  const details = lines.slice(1).map(({ categoryId, amount, description }) => {
    const name = description ?? categoryName(categories, categoryId) ?? m.category_uncategorized();
    return `${name} ${formatCurrency(amount)}`;
  });
  return m.transaction_including({ details: details.join(', ') });
}

// « Cash », or « Bank to Cash » for a transfer.
export function accountLabel(transaction: Transaction, accounts: Account[]) {
  const nameOf = (accountId?: string) => accounts.find(({ id }) => id === accountId)?.name;
  const name = nameOf(transaction.accountId);

  if (transaction.type === 'transfer') {
    return m.transfer_between({
      from: name ?? m.account_deleted(),
      to: nameOf(transaction.toAccountId) ?? m.account_deleted(),
    });
  }
  // an expense that someone else paid touches no account
  return name ?? m.debt_kind_paid_for_me();
}

// An opening balance is changed with its account, a debt and its interest from the debts page, fees
// with their transfer, and a deleted account keeps its transfers.
export function isEditable(
  transaction: Transaction,
  accounts: Account[],
): transaction is EditableTransaction {
  if (transaction.type === 'opening' || transaction.debtId || transaction.isTransferFee)
    return false;
  if (transaction.type !== 'transfer') return true;

  const isActive = (accountId?: string) => accounts.some(({ id }) => id === accountId);
  return isActive(transaction.accountId) && isActive(transaction.toAccountId);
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
      [transactionTitle(transaction), ...transaction.lines.map((line) => line.description ?? '')]
        .map(normalize)
        .some((title) => title.includes(text)) ||
      (isNumber &&
        [transaction, ...transaction.lines].some(({ amount }) => String(amount).includes(digits))),
  );
}

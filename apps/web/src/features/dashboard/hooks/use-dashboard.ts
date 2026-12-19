import { useState } from 'react';

import { useActiveAccount } from '@/features/account/hooks/use-active-account';
import { useCreateTransaction, useTransactions } from '@/features/transaction/transaction.hooks';
import {
  balanceOf,
  isInPeriod,
  shiftDate,
  summarizeTransactions,
} from '@/features/transaction/transaction.utils';
import { toastApiError } from '@/lib/api-error';
import { toIsoDate } from '@/lib/utils';

import type { Period, TypeFilter } from '@/features/transaction/transaction.utils';
import type { AddTransactionBody } from '@compta/contracts';

export function useDashboard() {
  const { accountsQuery, activeAccount: currentAccount } = useActiveAccount();
  const transactionsQuery = useTransactions();
  const { mutate: createTransaction } = useCreateTransaction();
  const [selectedDate, setSelectedDate] = useState(() => new Date());
  const [period, setPeriod] = useState<Period>('month');
  const [type, setType] = useState<TypeFilter>('all');

  const isPending = accountsQuery.isPending || transactionsQuery.isPending;
  const isError = accountsQuery.isError || transactionsQuery.isError;
  // Show nothing but a skeleton or an error until both loaded.
  const activeAccount = isPending || isError ? undefined : currentAccount;

  const transactions = activeAccount
    ? (transactionsQuery.data ?? []).filter(
        (transaction) => transaction.accountId === activeAccount.id,
      )
    : [];

  // With a single account the total would only repeat its balance.
  const accounts = accountsQuery.data ?? [];
  const totalBalance =
    activeAccount && accounts.length > 1
      ? balanceOf(accounts, transactionsQuery.data ?? [])
      : undefined;

  const periodTransactions = transactions.filter((transaction) =>
    isInPeriod(transaction.date, period, selectedDate),
  );
  // Newest day first, then income first; the sort is stable for the rest.
  const listedTransactions = periodTransactions
    .filter((transaction) => type === 'all' || transaction.type === type)
    .sort(
      (a, b) =>
        b.date.localeCompare(a.date) || Number(b.type === 'income') - Number(a.type === 'income'),
    );

  const today = new Date();
  const isCurrentPeriod = isInPeriod(toIsoDate(today), period, selectedDate);
  // A new transaction is dated on the chosen day, or today when the period includes it.
  const entryDate = period !== 'day' && isCurrentPeriod ? today : selectedDate;

  function selectDay(date: Date) {
    setSelectedDate(date);
    setPeriod('day');
  }

  // Only reachable from the arrows, which "All time" doesn't have.
  function stepPeriod(step: 1 | -1) {
    if (period !== 'all') setSelectedDate(shiftDate(selectedDate, period, step));
  }

  function retry() {
    if (accountsQuery.isError) accountsQuery.refetch();
    if (transactionsQuery.isError) transactionsQuery.refetch();
  }

  // The dialog closes on submit, so a failure can only be reported as a toast.
  function addTransaction(body: AddTransactionBody) {
    createTransaction(body, { onError: toastApiError });
  }

  const { income, expense } = summarizeTransactions(periodTransactions);

  return {
    isPending,
    isError,
    retry,
    activeAccount,
    transactions,
    // the balance is what the account holds, so it ignores the period
    summary: { balance: summarizeTransactions(transactions).balance, income, expense },
    totalBalance,
    selectedDate,
    selectDay,
    period,
    setPeriod,
    stepPeriod,
    isCurrentPeriod,
    goToCurrentPeriod: () => setSelectedDate(new Date()),
    type,
    setType,
    listedTransactions,
    entryIsoDate: toIsoDate(entryDate),
    addTransaction,
  };
}

import { useState } from 'react';

import { useActiveAccount } from '@/features/account/hooks/use-active-account';
import { useCreateTransaction, useTransactions } from '@/features/transaction/transaction.hooks';
import { balanceOf, summarizeTransactions } from '@/features/transaction/transaction.utils';
import { toastApiError } from '@/lib/api-error';
import { toIsoDate } from '@/lib/utils';

import type { AddTransactionBody } from '@compta/contracts';

export function useDashboard() {
  const { accountsQuery, activeAccount: currentAccount } = useActiveAccount();
  const transactionsQuery = useTransactions();
  const { mutate: createTransaction } = useCreateTransaction();
  const [selectedDate, setSelectedDate] = useState(() => new Date());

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

  const selectedIsoDate = toIsoDate(selectedDate);
  // Income first; the sort is stable, so each type keeps the newest-first order.
  const dayTransactions = transactions
    .filter((transaction) => transaction.date === selectedIsoDate)
    .sort((a, b) => Number(b.type === 'income') - Number(a.type === 'income'));

  function retry() {
    if (accountsQuery.isError) accountsQuery.refetch();
    if (transactionsQuery.isError) transactionsQuery.refetch();
  }

  // The dialog closes on submit, so a failure can only be reported as a toast.
  function addTransaction(body: AddTransactionBody) {
    createTransaction(body, { onError: toastApiError });
  }

  return {
    isPending,
    isError,
    retry,
    activeAccount,
    transactions,
    summary: summarizeTransactions(transactions),
    totalBalance,
    selectedDate,
    setSelectedDate,
    selectedIsoDate,
    dayTransactions,
    addTransaction,
  };
}

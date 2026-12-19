import { useState } from 'react';

import { useActiveAccount } from '@/features/account/hooks/use-active-account';
import { useCreateTransaction, useTransactions } from '@/features/transaction/transaction.hooks';
import { summarizeTransactions } from '@/features/transaction/transaction.utils';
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

  const selectedIsoDate = toIsoDate(selectedDate);
  const dayTransactions = transactions.filter(
    (transaction) => transaction.date === selectedIsoDate,
  );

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
    selectedDate,
    setSelectedDate,
    selectedIsoDate,
    dayTransactions,
    addTransaction,
  };
}

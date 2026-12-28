import { useState } from 'react';

import { useActiveAccount } from '@/features/account/hooks/use-active-account';
import { useActivities } from '@/features/activity/activity.hooks';
import { ALL_ACTIVITIES, activityFilter } from '@/features/activity/activity.utils';
import { useCategories } from '@/features/category/category.hooks';
import { ALL_CATEGORIES } from '@/features/category/category.utils';
import { useDashboardPeriod } from '@/features/dashboard/hooks/use-dashboard-period';
import { moneyFlow } from '@/features/transaction/money-flow';
import { useCreateTransaction, useTransactions } from '@/features/transaction/transaction.hooks';
import {
  balanceOf,
  isInAccount,
  isInPeriod,
  isIncomeOrExpense,
  summarizeTransactions,
} from '@/features/transaction/transaction.utils';
import { toastApiError } from '@/lib/api-error';
import { toIsoDate } from '@/lib/utils';

import type { TransactionInput } from '@/features/transaction/transaction.hooks';
import type { TypeFilter } from '@/features/transaction/transaction.utils';

export function useDashboard() {
  const { accountsQuery, activeAccount: currentAccount } = useActiveAccount();
  const transactionsQuery = useTransactions();
  const categoriesQuery = useCategories();
  const activitiesQuery = useActivities();
  const { mutate: createTransaction } = useCreateTransaction();
  const { selectedDate, period, openPeriod, ...periodActions } = useDashboardPeriod();
  const [type, setType] = useState<TypeFilter>('all');
  const [categoryId, setCategoryId] = useState<string | null>(ALL_CATEGORIES);
  const [activityId, setActivityId] = useState<string | null>(ALL_ACTIVITIES);

  const queries = [accountsQuery, transactionsQuery, categoriesQuery, activitiesQuery];
  const isPending = queries.some((query) => query.isPending);
  const isError = queries.some((query) => query.isError);
  const activeAccount = isPending || isError ? undefined : currentAccount;

  const transactions = activeAccount
    ? (transactionsQuery.data ?? []).filter((transaction) =>
        isInAccount(transaction, activeAccount.id),
      )
    : [];

  // With a single account the total would only repeat its balance.
  const accounts = accountsQuery.data ?? [];
  const totalBalance =
    activeAccount && accounts.length > 1
      ? balanceOf(accounts, transactionsQuery.data ?? [])
      : undefined;

  const activities = activitiesQuery.data ?? [];
  const isActivityFiltered = activityId !== ALL_ACTIVITIES;
  const isCategoryFiltered = categoryId !== ALL_CATEGORIES;
  // a debt may have an activity but no category, and the others have neither
  const activityTransactions = isActivityFiltered
    ? transactions
        .filter((transaction) => isIncomeOrExpense(transaction) || transaction.type === 'debt')
        .filter(activityFilter(activities, activityId))
    : transactions;
  const periodTransactions = activityTransactions.filter((transaction) =>
    isInPeriod(transaction.date, period, selectedDate),
  );
  const listedTransactions = periodTransactions
    .filter((transaction) => type === 'all' || transaction.type === type)
    .filter(
      (transaction) =>
        !isCategoryFiltered ||
        (isIncomeOrExpense(transaction) && transaction.categoryId === categoryId),
    )
    .sort(
      (a, b) =>
        b.date.localeCompare(a.date) || Number(b.type === 'income') - Number(a.type === 'income'),
    );

  const today = new Date();
  const isCurrentPeriod = isInPeriod(toIsoDate(today), period, selectedDate);
  const entryDate = period !== 'day' && isCurrentPeriod ? today : selectedDate;

  // Categories have a type, so the chosen one may not fit the new filter.
  function changeType(next: TypeFilter) {
    setType(next);
    setCategoryId(ALL_CATEGORIES);
  }

  function clearFilters() {
    changeType('all');
    setActivityId(ALL_ACTIVITIES);
  }

  function retry() {
    for (const query of queries) if (query.isError) query.refetch();
  }

  // The dialog closes on submit, so a failure can only be reported as a toast.
  function addTransaction(body: TransactionInput) {
    createTransaction(body, { onError: toastApiError });
  }

  // A column of the money flow: a month of the year, or a year of all time.
  function openFlow(start: Date) {
    openPeriod(start, period === 'year' ? 'month' : 'year');
  }

  const { income, expense } = summarizeTransactions(periodTransactions);

  return {
    isPending,
    isError,
    retry,
    accounts,
    activeAccount,
    transactions,
    // the balance is what the account holds, so it ignores the period and the activity
    summary: {
      balance: activeAccount ? balanceOf([activeAccount], transactions) : 0,
      income,
      expense,
    },
    totalBalance,
    flow: activeAccount
      ? moneyFlow(
          isActivityFiltered
            ? activityTransactions.filter(isIncomeOrExpense)
            : activityTransactions,
          activeAccount.id,
          period,
          selectedDate,
        )
      : [],
    openFlow: period === 'month' ? undefined : openFlow,
    selectedDate,
    period,
    ...periodActions,
    isCurrentPeriod,
    type,
    setType: changeType,
    categories: categoriesQuery.data ?? [],
    categoryId,
    setCategoryId,
    activities,
    activityId,
    setActivityId,
    isActivityFiltered,
    isCategoryFiltered,
    clearFilters,
    listedTransactions,
    entryIsoDate: toIsoDate(entryDate),
    addTransaction,
  };
}

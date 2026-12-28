import { useAccount } from '@/features/account/account.hooks';
import { useActivities } from '@/features/activity/activity.hooks';
import { useCategories } from '@/features/category/category.hooks';
import { useDebts } from '@/features/debt/debt.hooks';
import { useScheduledPayments } from '@/features/scheduled-payment/scheduled-payment.hooks';
import { useTransactions } from '@/features/transaction/transaction.hooks';
import { balanceOf } from '@/features/transaction/transaction.utils';

export function useUpcoming() {
  const paymentsQuery = useScheduledPayments();
  const debtsQuery = useDebts();
  const accountsQuery = useAccount();
  const transactionsQuery = useTransactions();
  const categoriesQuery = useCategories();
  const activitiesQuery = useActivities();

  const queries = [
    paymentsQuery,
    debtsQuery,
    accountsQuery,
    transactionsQuery,
    categoriesQuery,
    activitiesQuery,
  ];
  const accounts = accountsQuery.data ?? [];

  function retry() {
    for (const query of queries) if (query.isError) query.refetch();
  }

  return {
    isPending: queries.some((query) => query.isPending),
    isError: queries.some((query) => query.isError),
    retry,
    payments: paymentsQuery.data ?? [],
    debts: debtsQuery.data ?? [],
    accounts,
    balance: balanceOf(accounts, transactionsQuery.data ?? []),
    categories: categoriesQuery.data ?? [],
    activities: activitiesQuery.data ?? [],
  };
}

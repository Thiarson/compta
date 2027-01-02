import { useMemo } from 'react';

import { useAccount } from '@/features/account/account.hooks';
import { useActivities } from '@/features/activity/activity.hooks';
import { useCategories } from '@/features/category/category.hooks';
import { useTransactions } from '@/features/transaction/transaction.hooks';
import { describeTransaction } from '@/features/transaction/transaction.match';

// Kept while typing, which would lag with thousands of transactions.
export function useTransactionDetails() {
  const { data: transactions } = useTransactions();
  const { data: accounts } = useAccount();
  const { data: categories } = useCategories();
  const { data: activities } = useActivities();

  return useMemo(() => {
    const names = {
      accounts: accounts ?? [],
      categories: categories ?? [],
      activities: activities ?? [],
    };
    return (transactions ?? []).map((transaction) => describeTransaction(transaction, names));
  }, [transactions, accounts, categories, activities]);
}

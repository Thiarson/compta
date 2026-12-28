import { useAccount } from '@/features/account/account.hooks';
import { useActivities } from '@/features/activity/activity.hooks';
import { useCategories } from '@/features/category/category.hooks';
import { useDebts } from '@/features/debt/debt.hooks';

export function useDebtsPage() {
  const debtsQuery = useDebts();
  const accountsQuery = useAccount();
  const categoriesQuery = useCategories();
  const activitiesQuery = useActivities();

  const queries = [debtsQuery, accountsQuery, categoriesQuery, activitiesQuery];

  function retry() {
    for (const query of queries) if (query.isError) query.refetch();
  }

  return {
    isPending: queries.some((query) => query.isPending),
    isError: queries.some((query) => query.isError),
    retry,
    debts: debtsQuery.data ?? [],
    accounts: accountsQuery.data ?? [],
    categories: categoriesQuery.data ?? [],
    activities: activitiesQuery.data ?? [],
  };
}

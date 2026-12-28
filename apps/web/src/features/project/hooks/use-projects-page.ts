import { useAccount } from '@/features/account/account.hooks';
import { useCategories } from '@/features/category/category.hooks';
import { useProjects } from '@/features/project/project.hooks';
import { useTransactions } from '@/features/transaction/transaction.hooks';
import { balanceOf } from '@/features/transaction/transaction.utils';

export function useProjectsPage() {
  const projectsQuery = useProjects();
  const accountsQuery = useAccount();
  const transactionsQuery = useTransactions();

  const categoriesQuery = useCategories();

  const queries = [projectsQuery, accountsQuery, transactionsQuery, categoriesQuery];

  function retry() {
    for (const query of queries) if (query.isError) query.refetch();
  }

  return {
    isPending: queries.some((query) => query.isPending),
    isError: queries.some((query) => query.isError),
    retry,
    projects: projectsQuery.data ?? [],
    accounts: accountsQuery.data ?? [],
    categories: categoriesQuery.data ?? [],
    balance: balanceOf(accountsQuery.data ?? [], transactionsQuery.data ?? []),
  };
}

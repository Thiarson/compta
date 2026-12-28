import { useAccount } from '@/features/account/account.hooks';
import { useBudget, useMonthExpenses } from '@/features/budget/budget.hooks';
import { summarizeSpending } from '@/features/budget/budget.utils';
import { useCategories } from '@/features/category/category.hooks';
import { useDebts } from '@/features/debt/debt.hooks';
import { useProjects } from '@/features/project/project.hooks';
import { totalSetAside } from '@/features/project/project.utils';
import { useScheduledPayments } from '@/features/scheduled-payment/scheduled-payment.hooks';
import { groupDues, totalOf } from '@/features/scheduled-payment/scheduled-payment.utils';
import { useTransactions } from '@/features/transaction/transaction.hooks';
import { balanceOf, toIsoPeriod } from '@/features/transaction/transaction.utils';

export function usePlanSummary() {
  const today = new Date();
  const month = toIsoPeriod('month', today);
  const accountsQuery = useAccount();
  const transactionsQuery = useTransactions();
  const projectsQuery = useProjects();
  const paymentsQuery = useScheduledPayments();
  const debtsQuery = useDebts();
  const budgetQuery = useBudget(month);
  const expensesQuery = useMonthExpenses(month);
  const categoriesQuery = useCategories();

  const queries = [
    accountsQuery,
    transactionsQuery,
    projectsQuery,
    paymentsQuery,
    debtsQuery,
    budgetQuery,
    expensesQuery,
    categoriesQuery,
  ];

  function retry() {
    for (const query of queries) if (query.isError) query.refetch();
  }

  const { late, soon } = groupDues(paymentsQuery.data ?? [], debtsQuery.data ?? [], today);
  const dues = [...late, ...soon];

  return {
    isPending: queries.some((query) => query.isPending),
    isError: queries.some((query) => query.isError),
    retry,
    balance: balanceOf(accountsQuery.data ?? [], transactionsQuery.data ?? []),
    setAside: totalSetAside(projectsQuery.data ?? []),
    dues,
    dueTotal: totalOf(dues),
    spending: summarizeSpending(
      categoriesQuery.data ?? [],
      budgetQuery.data?.plan?.amounts ?? [],
      expensesQuery.data ?? [],
    ),
  };
}

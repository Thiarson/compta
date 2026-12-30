import { useAccount } from '@/features/account/account.hooks';
import { useDebts } from '@/features/debt/debt.hooks';
import { totalsOf } from '@/features/debt/debt.utils';
import { useProjects } from '@/features/project/project.hooks';
import { totalSetAside } from '@/features/project/project.utils';
import { useScheduledPayments } from '@/features/scheduled-payment/scheduled-payment.hooks';
import { groupDues, totalOf } from '@/features/scheduled-payment/scheduled-payment.utils';
import { useTransactions } from '@/features/transaction/transaction.hooks';
import { balanceOf } from '@/features/transaction/transaction.utils';
import { combineQueries } from '@/lib/queries';

export function useMoneyPlan() {
  const accountsQuery = useAccount();
  const transactionsQuery = useTransactions();
  const projectsQuery = useProjects();
  const paymentsQuery = useScheduledPayments();
  const debtsQuery = useDebts();

  const accounts = accountsQuery.data ?? [];
  const transactions = transactionsQuery.data ?? [];
  const projects = projectsQuery.data ?? [];
  const dues = groupDues(paymentsQuery.data ?? [], debtsQuery.data ?? [], new Date()).within30Days;
  const bills = dues.filter(({ payment }) => payment);
  const billTotal = totalOf(bills);
  const balance = balanceOf(accounts, transactions);
  const setAside = totalSetAside(projects);

  return {
    ...combineQueries(accountsQuery, transactionsQuery, projectsQuery, paymentsQuery, debtsQuery),
    accounts: accounts.map((account) => ({
      ...account,
      balance: balanceOf([account], transactions),
    })),
    balance,
    setAside,
    goalCount: projects.filter(({ finishedOn }) => finishedOn === null).length,
    dues,
    billCount: bills.length,
    billTotal,
    // Told apart: a large debt would hide what is there to spend.
    owed: totalsOf(debtsQuery.data ?? []).iOwe,
    owedSoon: totalOf(dues.filter(({ debt }) => debt)).amount,
    free: {
      amount: balance - setAside - billTotal.amount,
      isApproximate: billTotal.isApproximate,
    },
  };
}

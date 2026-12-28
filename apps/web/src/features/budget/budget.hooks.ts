import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { categoryKeys } from '@/features/category/category.hooks';
import { transactionKeys } from '@/features/transaction/transaction.hooks';
import { budgetApi } from './budget.api';

import type { BudgetResponse, MonthExpensesResponse, SaveBudgetBody } from '@compta/contracts';

export type BudgetPlan = NonNullable<BudgetResponse['plan']>;

export type Expense = MonthExpensesResponse[number];

const budgetKeys = {
  // under the categories, since archiving one takes it out of the coming months
  plans: () => [...categoryKeys.categories(), 'budget'] as const,
  plan: (month: string) => [...budgetKeys.plans(), month] as const,
  // under the transactions, so that changing one refreshes them
  expenses: (month: string) => [...transactionKeys.transactions(), 'expenses', month] as const,
  suggestions: (month: string) =>
    [...transactionKeys.transactions(), 'budget-suggestions', month] as const,
};

export function useBudget(month: string) {
  return useQuery({
    queryKey: budgetKeys.plan(month),
    queryFn: () => budgetApi.budget(month),
  });
}

export function useMonthExpenses(month: string) {
  return useQuery({
    queryKey: budgetKeys.expenses(month),
    queryFn: () => budgetApi.expenses(month),
  });
}

export function useBudgetSuggestions(month: string, enabled: boolean) {
  return useQuery({
    queryKey: budgetKeys.suggestions(month),
    queryFn: () => budgetApi.suggestions(month),
    enabled,
  });
}

export function useSaveBudget() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ month, body }: { month: string; body: SaveBudgetBody }) =>
      budgetApi.saveBudget(month, body),
    // every month: the following ones may reuse this plan
    onSuccess: () => queryClient.invalidateQueries({ queryKey: budgetKeys.plans() }),
  });
}

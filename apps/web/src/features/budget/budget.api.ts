import { apiFetch } from '@/lib/api-client';

import type {
  BudgetResponse,
  BudgetSuggestionsResponse,
  MonthExpensesResponse,
  SaveBudgetBody,
} from '@compta/contracts';

export const budgetApi = {
  budget: (month: string) => apiFetch<BudgetResponse>(`/budgets?month=${month}`),

  saveBudget: (month: string, body: SaveBudgetBody) =>
    apiFetch<void>(`/budgets/${month}`, { method: 'PUT', body }),

  suggestions: (month: string) =>
    apiFetch<BudgetSuggestionsResponse>(`/budgets/suggestions?month=${month}`),

  expenses: (month: string) => apiFetch<MonthExpensesResponse>(`/budgets/expenses?month=${month}`),
};

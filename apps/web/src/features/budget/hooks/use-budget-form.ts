import { useState } from 'react';

import {
  useBudgetSuggestions,
  useSaveBudget,
  type BudgetPlan,
} from '@/features/budget/budget.hooks';
import { sumAmounts } from '@/features/budget/budget.utils';
import { parseAmount } from '@/lib/utils';

import type { Category } from '@/features/category/category.hooks';
import type { SubmitEvent } from 'react';

const isInvalid = (text: string) => parseAmount(text) === null;

export function useBudgetForm({
  month,
  plan,
  categories,
  savings,
  open,
  onOpenChange,
}: {
  month: string;
  plan: BudgetPlan | null;
  categories: Category[];
  savings: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { mutate, error, isPending } = useSaveBudget();
  const suggestions = useBudgetSuggestions(month, open).data;
  const [income, setIncome] = useState(String(plan?.income || ''));
  const [texts, setTexts] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      (plan?.amounts ?? []).map(({ categoryId, amount }) => [categoryId, String(amount)]),
    ),
  );
  const [touched, setTouched] = useState(false);

  const textOf = (categoryId: string) => texts[categoryId] ?? '';
  const suggestionOf = (categoryId: string) =>
    suggestions?.amounts.find((suggestion) => suggestion.categoryId === categoryId)?.amount;

  const filled = categories.filter(({ id }) => textOf(id) !== '');
  const amounts = filled.map(({ id }) => ({
    categoryId: id,
    amount: parseAmount(textOf(id)) ?? 0,
  }));
  const canSuggest =
    (income === '' && !!suggestions?.income) ||
    categories.some(({ id }) => textOf(id) === '' && suggestionOf(id));

  function fillFromSuggestions() {
    if (income === '') setIncome(String(suggestions?.income ?? ''));
    setTexts((current) => ({
      ...current,
      ...Object.fromEntries(
        categories
          .filter(({ id }) => !current[id])
          .map(({ id }) => [id, String(suggestionOf(id) || '')]),
      ),
    }));
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setTouched(true);
    if (isInvalid(income) || filled.some(({ id }) => isInvalid(textOf(id)))) return;

    mutate(
      { month, body: { income: parseAmount(income)!, amounts } },
      { onSuccess: () => onOpenChange(false) },
    );
  }

  return {
    income,
    setIncome,
    showIncomeError: touched && isInvalid(income),
    suggestedIncome: suggestions?.income,
    textOf,
    setText: (categoryId: string, text: string) =>
      setTexts((current) => ({ ...current, [categoryId]: text })),
    showErrorOf: (categoryId: string) =>
      touched && textOf(categoryId) !== '' && isInvalid(textOf(categoryId)),
    suggestionOf,
    canSuggest,
    fillFromSuggestions,
    leftToAssign: (parseAmount(income) ?? 0) - sumAmounts(amounts) - savings,
    handleSubmit,
    error,
    isPending,
  };
}

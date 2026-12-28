import { useState } from 'react';

import { AmountField } from '@/components/amount-field';
import { Button } from '@/components/ui/button';
import { FormDialog } from '@/components/ui/form-dialog';
import { NewCategoryField } from '@/features/budget/components/new-category-field';
import { sumAmounts } from '@/features/budget/budget.utils';
import { useBudgetForm } from '@/features/budget/hooks/use-budget-form';
import { StarterSets } from '@/features/category/components/starter-sets';
import { periodLabel } from '@/features/transaction/transaction.utils';
import { errorMessage } from '@/lib/api-error';
import { cn, formatCurrency, fromIsoDate } from '@/lib/utils';
import { m } from '@/paraglide/messages';

import type { BudgetPlan, Expense } from '@/features/budget/budget.hooks';
import type { Category } from '@/features/category/category.hooks';

export function BudgetDialog({
  month,
  plan,
  categories,
  savings,
  expenses,
  dues,
  open,
  onOpenChange,
}: {
  month: string;
  plan: BudgetPlan | null;
  categories: Category[];
  savings: number;
  expenses: Expense[];
  dues: Map<string | null, number>;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  // kept while the dialog closes, when the plan just saved is already there
  const [title] = useState(() => (plan ? m.budget_edit() : m.budget_create()));
  const plannable = categories.filter(
    ({ id, type, isArchived }) =>
      type === 'expense' &&
      (!isArchived || plan?.amounts.some(({ categoryId }) => categoryId === id)),
  );
  const form = useBudgetForm({ month, plan, categories: plannable, savings, open, onOpenChange });
  const isOverAssigned = form.leftToAssign < 0;

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description={m.budget_form_description({
        month: periodLabel('month', fromIsoDate(`${month}-01`)),
      })}
      submitLabel={form.isPending ? m.saving() : m.save()}
      isSubmitDisabled={form.isPending}
      error={form.error && errorMessage(form.error)}
      onSubmit={form.handleSubmit}
    >
      <AmountField
        id="budget-income"
        label={m.budget_income()}
        value={form.income}
        onValueChange={form.setIncome}
        showError={form.showIncomeError}
        hint={
          form.suggestedIncome
            ? m.budget_lowest_income({ amount: formatCurrency(form.suggestedIncome) })
            : undefined
        }
      />
      {form.canSuggest && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-auto self-start whitespace-normal"
          onClick={form.fillFromSuggestions}
        >
          {m.budget_use_suggestions()}
        </Button>
      )}
      {plannable.length === 0 && <StarterSets categories={categories} />}
      {plannable.map(({ id, name }) => {
        const suggestion = form.suggestionOf(id);
        const due = dues.get(id) ?? 0;
        const spent = sumAmounts(expenses.filter(({ categoryId }) => categoryId === id));
        // the limit covers the whole month, so what is already spent counts too
        const needed = formatCurrency(spent + due);
        const useNeeded =
          spent > 0
            ? m.budget_use_spent_and_due({
                amount: needed,
                spent: formatCurrency(spent),
                due: formatCurrency(due),
              })
            : m.budget_use_due({ amount: needed });
        return (
          <div key={id} className="flex flex-col gap-2">
            <AmountField
              id={`budget-${id}`}
              label={m.budget_limit_of({ name })}
              value={form.textOf(id)}
              onValueChange={(text) => form.setText(id, text)}
              showError={form.showErrorOf(id)}
              hint={
                suggestion ? m.budget_average({ amount: formatCurrency(suggestion) }) : undefined
              }
            />
            {due > 0 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-auto self-start text-left whitespace-normal"
                aria-label={`${name}: ${useNeeded}`}
                onClick={() => form.setText(id, String(spent + due))}
              >
                {useNeeded}
              </Button>
            )}
          </div>
        );
      })}
      <NewCategoryField />
      <div className="sticky bottom-0 border-t bg-popover py-2 tabular-nums">
        {savings > 0 && (
          <p className="text-muted-foreground">
            {m.budget_savings_planned({ amount: formatCurrency(savings) })}
          </p>
        )}
        <p
          role="status"
          className={cn('flex justify-between font-medium', isOverAssigned && 'text-destructive')}
        >
          <span>{isOverAssigned ? m.budget_over_assigned() : m.budget_to_assign()}</span>{' '}
          <span>{formatCurrency(Math.abs(form.leftToAssign))}</span>
        </p>
      </div>
    </FormDialog>
  );
}

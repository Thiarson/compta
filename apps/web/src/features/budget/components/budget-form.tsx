import { useState } from 'react';

import { AmountField } from '@/components/amount-field';
import { PageHeader } from '@/components/layout/page-header';
import { Section } from '@/components/section';
import { Button } from '@/components/ui/button';
import { DiscardDialog } from '@/components/ui/discard-dialog';
import { FieldError } from '@/components/ui/field';
import { Panel } from '@/components/ui/panel';
import { NewCategoryField } from '@/features/budget/components/new-category-field';
import { sumAmounts } from '@/features/budget/budget.utils';
import { useBudgetForm } from '@/features/budget/hooks/use-budget-form';
import { StarterSets } from '@/features/category/components/starter-sets';
import { PanelHistoryContext } from '@/hooks/use-close-on-back';
import { useLeaveGuard } from '@/hooks/use-leave-guard';
import { periodLabel } from '@/features/transaction/transaction.utils';
import { errorMessage } from '@/lib/api-error';
import { cn, formatCurrency, fromIsoDate } from '@/lib/utils';
import { m } from '@/paraglide/messages';

import type { BudgetPlan, Expense } from '@/features/budget/budget.hooks';
import type { Category } from '@/features/category/category.hooks';

export function BudgetForm({
  month,
  plan,
  categories,
  savings,
  expenses,
  dues,
  onLeave,
}: {
  month: string;
  plan: BudgetPlan | null;
  categories: Category[];
  savings: number;
  expenses: Expense[];
  dues: Map<string | null, number>;
  onLeave: () => void;
}) {
  // kept while the page closes, when the plan just saved is already there
  const [title] = useState(() => (plan ? m.budget_edit() : m.budget_create()));
  const plannable = categories.filter(
    ({ id, type, isArchived }) =>
      type === 'expense' &&
      (!isArchived || plan?.amounts.some(({ categoryId }) => categoryId === id)),
  );
  const form = useBudgetForm({ month, plan, categories: plannable, savings, onSaved: onLeave });
  const { requestLeave, discardDialog } = useLeaveGuard([
    form.income,
    // without the empty ones, as adding a category here is already saved
    plannable.filter(({ id }) => form.textOf(id)).map(({ id }) => [id, form.textOf(id)]),
  ]);
  const isOverAssigned = form.leftToAssign < 0;

  return (
    <form aria-label={title} onSubmit={form.handleSubmit} className="flex flex-col gap-5 md:gap-6">
      <PageHeader title={title} />
      <p className="text-muted-foreground">
        {m.budget_form_description({ month: periodLabel('month', fromIsoDate(`${month}-01`)) })}
      </p>

      <Panel className="gap-4">
        <div className="md:max-w-md">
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
        </div>
        {form.canSuggest && (
          <Button
            variant="outline"
            className="self-start whitespace-normal"
            onClick={form.fillFromSuggestions}
          >
            {m.budget_use_suggestions()}
          </Button>
        )}
      </Panel>

      {plannable.length === 0 && <StarterSets categories={categories} />}
      <Section title={m.budget_planned_spending()}>
        <div className="grid gap-x-8 gap-y-5 md:grid-cols-2">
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
            const hints = [
              spent > 0 && m.budget_already_spent({ amount: formatCurrency(spent) }),
              suggestion && m.budget_average({ amount: formatCurrency(suggestion) }),
            ].filter(Boolean);
            return (
              <div key={id} className="flex flex-col gap-2">
                <AmountField
                  id={`budget-${id}`}
                  label={m.budget_limit_of({ name })}
                  value={form.textOf(id)}
                  onValueChange={(text) => form.setText(id, text)}
                  showError={form.showErrorOf(id)}
                  hint={hints.join('. ') || undefined}
                />
                {due > 0 && (
                  <Button
                    variant="outline"
                    className="self-start text-left whitespace-normal"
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
        </div>
      </Section>

      <div className="sticky bottom-0 z-10 flex flex-col gap-3 rounded-t-xl border bg-background p-4 pb-[max(--spacing(4),env(safe-area-inset-bottom))] tabular-nums md:flex-row md:items-center md:px-6">
        <div className="min-w-0 flex-1">
          <p
            role="status"
            className={cn(
              'flex justify-between gap-3 text-lg font-semibold md:justify-start',
              isOverAssigned && 'text-destructive',
            )}
          >
            <span>{isOverAssigned ? m.budget_over_assigned() : m.budget_to_assign()}</span>{' '}
            <span>{formatCurrency(Math.abs(form.leftToAssign))}</span>
          </p>
          {savings > 0 && (
            <p className="text-sm text-muted-foreground">
              {m.budget_savings_planned({ amount: formatCurrency(savings) })}
            </p>
          )}
          {form.error && <FieldError>{errorMessage(form.error)}</FieldError>}
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => requestLeave(onLeave)}>
            {m.cancel()}
          </Button>
          <Button type="submit" className="max-md:flex-1" disabled={form.isPending}>
            {form.isPending ? m.saving() : m.save()}
          </Button>
        </div>
      </div>
      {/* Back asks this question, so it must not also close it */}
      <PanelHistoryContext value={null}>
        <DiscardDialog {...discardDialog} />
      </PanelHistoryContext>
    </form>
  );
}

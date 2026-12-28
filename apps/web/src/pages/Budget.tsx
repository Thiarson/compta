import { PencilIcon } from 'lucide-react';

import { EmptyState } from '@/components/empty-state';
import { LoadError } from '@/components/errors/load-error';
import { AppPage } from '@/components/layout/app-page';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DotCalendar } from '@/components/ui/dot-calendar';
import { Skeleton } from '@/components/ui/skeleton';
import { summarizeDues, summarizeSavings, summarizeSpending } from '@/features/budget/budget.utils';
import { BudgetDialog } from '@/features/budget/components/budget-dialog';
import { BudgetList } from '@/features/budget/components/budget-list';
import { BudgetSummary } from '@/features/budget/components/budget-summary';
import { ExpenseList } from '@/features/budget/components/expense-list';
import { ExpensesSheet } from '@/features/budget/components/expenses-sheet';
import { PlanFigures } from '@/features/budget/components/plan-figures';
import { SavingsCard } from '@/features/budget/components/savings-card';
import { useBudgetPage } from '@/features/budget/hooks/use-budget-page';
import { PeriodStepper } from '@/features/transaction/components/period-stepper';
import { periodLabel, toIsoPeriod } from '@/features/transaction/transaction.utils';
import { useFormDialog } from '@/hooks/use-form-dialog';
import { useIsMobile } from '@/hooks/use-mobile';
import { formatCurrency, fromIsoDate } from '@/lib/utils';
import { m } from '@/paraglide/messages';

export function BudgetPage() {
  const page = useBudgetPage();
  const { plan, categories, expenses, date, month, selectedDay } = page;
  const budgetDialog = useFormDialog();
  const expensesSheet = useFormDialog<{ categoryId: string | null }>();
  const isMobile = useIsMobile();

  const currentMonth = toIsoPeriod('month', new Date());
  const monthLabel = periodLabel('month', date);
  const dues = summarizeDues(page.payments, month, currentMonth);
  const spending = summarizeSpending(categories, plan?.amounts ?? [], expenses, dues);
  const savings = summarizeSavings(page.projects, month, currentMonth);
  const expensesThatDay = expenses.filter((expense) => expense.date === selectedDay);

  const nameOf = (categoryId: string | null) =>
    categories.find(({ id }) => id === categoryId)?.name ?? m.category_uncategorized();

  const calendar = (
    <DotCalendar
      dots={expenses.map(({ date: day, description, amount }) => ({
        date: day,
        isLate: false,
        label: `${description ?? ''} ${formatCurrency(amount)}`,
      }))}
      selected={selectedDay}
      onSelect={page.selectDay}
      month={date}
      onMonthChange={page.showMonth}
    />
  );

  return (
    <AppPage
      title={m.budget()}
      // on a phone the sidebar is closed, which would hide the dots
      calendar={isMobile ? undefined : calendar}
      action={
        plan && (
          <Button size="sm" onClick={() => budgetDialog.show()}>
            <PencilIcon />
            {m.budget_edit()}
          </Button>
        )
      }
    >
      <PeriodStepper
        period="month"
        label={monthLabel}
        isCurrentPeriod={month === currentMonth}
        onStep={page.stepMonth}
        onReset={() => page.showMonth(new Date())}
      />
      {page.isPending ? (
        <Skeleton className="h-40 rounded-xl" />
      ) : page.isError ? (
        <LoadError onRetry={page.retry} />
      ) : (
        <>
          {plan ? (
            <>
              {plan.month !== month && (
                <p className="text-muted-foreground">
                  {m.budget_reused({
                    month: periodLabel('month', fromIsoDate(`${plan.month}-01`)),
                  })}
                </p>
              )}
              <PlanFigures income={plan.income} planned={spending.limit + savings.planned} />
              {spending.planned.length > 0 && (
                <BudgetSummary
                  limit={spending.limit}
                  spent={spending.spent}
                  due={spending.due}
                  isCurrentMonth={month === currentMonth}
                />
              )}
            </>
          ) : (
            <EmptyState
              title={m.budget_empty()}
              description={m.budget_empty_description()}
              actionLabel={m.budget_create()}
              onAction={() => budgetDialog.show()}
            />
          )}
          {isMobile && <Card className="px-4">{calendar}</Card>}
          {selectedDay ? (
            <section className="flex flex-col gap-2">
              <h2 className="text-sm font-medium text-muted-foreground">
                {periodLabel('day', fromIsoDate(selectedDay))}
              </h2>
              {expensesThatDay.length > 0 ? (
                <Card className="px-4 py-0">
                  <ExpenseList
                    label={periodLabel('day', fromIsoDate(selectedDay))}
                    expenses={expensesThatDay}
                    nameOf={nameOf}
                  />
                </Card>
              ) : (
                <p className="text-muted-foreground">{m.budget_no_expenses_that_day()}</p>
              )}
              <Button
                variant="outline"
                size="sm"
                className="self-start"
                onClick={() => page.selectDay(undefined)}
              >
                {m.upcoming_show_all()}
              </Button>
            </section>
          ) : (
            <>
              <BudgetList
                title={m.budget_planned()}
                rows={spending.planned}
                nameOf={nameOf}
                onOpen={(categoryId) => expensesSheet.show({ categoryId })}
              />
              {plan && <SavingsCard saved={savings.saved} planned={savings.planned} />}
              <BudgetList
                title={m.budget_unplanned()}
                rows={spending.unplanned}
                nameOf={nameOf}
                onOpen={(categoryId) => expensesSheet.show({ categoryId })}
              />
            </>
          )}
        </>
      )}

      {!page.isPending && (
        <BudgetDialog
          key={`${month}-${budgetDialog.key}`}
          month={month}
          plan={plan}
          categories={categories}
          savings={savings.planned}
          expenses={expenses}
          dues={dues}
          open={budgetDialog.open}
          onOpenChange={budgetDialog.setOpen}
        />
      )}
      {expensesSheet.item && (
        <ExpensesSheet
          title={nameOf(expensesSheet.item.categoryId)}
          monthLabel={monthLabel}
          expenses={expenses.filter(
            ({ categoryId }) => categoryId === expensesSheet.item?.categoryId,
          )}
          nameOf={nameOf}
          open={expensesSheet.open}
          onOpenChange={expensesSheet.setOpen}
        />
      )}
    </AppPage>
  );
}

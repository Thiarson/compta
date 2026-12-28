import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { ExpenseList } from '@/features/budget/components/expense-list';
import { m } from '@/paraglide/messages';

import type { Expense } from '@/features/budget/budget.hooks';

export function ExpensesSheet({
  title,
  monthLabel,
  expenses,
  nameOf,
  open,
  onOpenChange,
}: {
  title: string;
  monthLabel: string;
  expenses: Expense[];
  nameOf: (categoryId: string | null) => string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="overflow-y-auto">
        <SheetHeader>
          <SheetTitle>{title}</SheetTitle>
          <SheetDescription>{monthLabel}</SheetDescription>
        </SheetHeader>
        <div className="px-4">
          {expenses.length > 0 ? (
            <ExpenseList label={title} expenses={expenses} nameOf={nameOf} />
          ) : (
            <p className="text-muted-foreground">{m.budget_no_expenses()}</p>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

import { shortDate } from '@/features/scheduled-payment/scheduled-payment.utils';
import { formatCurrency } from '@/lib/utils';

import type { Expense } from '@/features/budget/budget.hooks';

export function ExpenseList({
  label,
  expenses,
  nameOf,
}: {
  label: string;
  expenses: Expense[];
  nameOf: (categoryId: string | null) => string;
}) {
  return (
    <ul aria-label={label} className="divide-y">
      {expenses.map(({ id, description, date, categoryId, amount }) => (
        <li key={id} className="flex items-center justify-between gap-2 py-3">
          <div className="min-w-0">
            <p className="truncate font-medium">{description}</p>
            <p className="text-xs text-muted-foreground">
              {shortDate(date)} · {nameOf(categoryId)}
            </p>
          </div>
          <span className="font-medium whitespace-nowrap tabular-nums">
            {formatCurrency(amount)}
          </span>
        </li>
      ))}
    </ul>
  );
}

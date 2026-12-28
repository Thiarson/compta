import { Card } from '@/components/ui/card';
import { daysLeftInMonth } from '@/features/budget/budget.utils';
import { cn, formatCurrency } from '@/lib/utils';
import { m } from '@/paraglide/messages';

export function BudgetSummary({
  limit,
  spent,
  isCurrentMonth,
}: {
  limit: number;
  spent: number;
  isCurrentMonth: boolean;
}) {
  const left = limit - spent;
  const isOver = left < 0;
  const perDay = Math.floor(left / daysLeftInMonth(new Date()));

  return (
    <Card className="gap-1 px-4">
      <p className="text-muted-foreground">{isOver ? m.budget_over() : m.budget_left()}</p>
      <p
        className={cn(
          'font-heading text-2xl font-semibold tabular-nums',
          isOver && 'text-destructive',
        )}
      >
        {formatCurrency(Math.abs(left))}
      </p>
      <p className="text-muted-foreground tabular-nums">
        {isCurrentMonth && perDay > 0
          ? m.budget_of_per_day({ limit: formatCurrency(limit), amount: formatCurrency(perDay) })
          : m.budget_of({ limit: formatCurrency(limit) })}
      </p>
    </Card>
  );
}

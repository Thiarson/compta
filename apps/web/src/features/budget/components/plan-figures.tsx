import { Card } from '@/components/ui/card';
import { cn, formatCurrency } from '@/lib/utils';
import { m } from '@/paraglide/messages';

export function PlanFigures({ income, planned }: { income: number; planned: number }) {
  const left = income - planned;
  const isOver = left < 0;

  return (
    <Card className="px-4">
      <dl className="grid gap-3 tabular-nums sm:grid-cols-3">
        <Figure label={m.budget_income_label()} amount={income} />
        <Figure label={m.budget_planned()} amount={planned} />
        <Figure
          label={isOver ? m.budget_over_assigned() : m.budget_to_assign()}
          amount={Math.abs(left)}
          isOver={isOver}
        />
      </dl>
    </Card>
  );
}

function Figure({
  label,
  amount,
  isOver = false,
}: {
  label: string;
  amount: number;
  isOver?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-2 sm:flex-col sm:justify-start sm:gap-0">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={cn('font-medium', isOver && 'text-destructive')}>{formatCurrency(amount)}</dd>
    </div>
  );
}

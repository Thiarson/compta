import { AlertText } from '@/components/alert-text';
import { isNearLimit } from '@/features/budget/budget.utils';
import { formatCurrency } from '@/lib/utils';
import { m } from '@/paraglide/messages';

export function BudgetStatus({ spent, limit }: { spent: number; limit: number }) {
  const left = limit - spent;

  if (left < 0) {
    return <AlertText>{m.budget_amount_over({ amount: formatCurrency(-left) })}</AlertText>;
  }
  if (left === 0) return <span className="text-muted-foreground">{m.budget_all_spent()}</span>;
  if (isNearLimit(spent, limit)) {
    return (
      <AlertText tone="warning">{m.budget_amount_left({ amount: formatCurrency(left) })}</AlertText>
    );
  }
  return <span className="font-semibold">{formatCurrency(left)}</span>;
}

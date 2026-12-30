import { Bar } from '@/components/ui/bar';
import { repaidOf } from '@/features/debt/debt.utils';
import { formatCurrency } from '@/lib/utils';
import { m } from '@/paraglide/messages';

import type { Debt } from '@/features/debt/debt.hooks';

export function DebtProgress({ debt }: { debt: Debt }) {
  const repaid = repaidOf(debt);

  return (
    <>
      <Bar max={debt.amount} parts={[{ value: repaid, className: 'bg-primary' }]} />
      <p className="text-sm text-muted-foreground tabular-nums">
        {m.debt_progress({ repaid: formatCurrency(repaid), amount: formatCurrency(debt.amount) })}
      </p>
    </>
  );
}

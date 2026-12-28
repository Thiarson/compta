import { remainingOf } from '@/features/debt/debt.utils';
import { shortDate } from '@/features/scheduled-payment/scheduled-payment.utils';
import { toIsoDate } from '@/lib/utils';
import { m } from '@/paraglide/messages';

import type { Debt } from '@/features/debt/debt.hooks';

export function DebtStatus({ debt }: { debt: Debt }) {
  if (remainingOf(debt) === 0) return m.debt_repaid();
  if (!debt.dueDate) return m.debt_no_due_date();

  const date = shortDate(debt.dueDate);
  if (debt.dueDate >= toIsoDate(new Date())) return m.debt_due_on({ date });

  return <span className="text-destructive">{m.debt_late_since({ date })}</span>;
}

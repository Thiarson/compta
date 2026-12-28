import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ProgressBar } from '@/components/ui/progress-bar';
import { DebtStatus } from '@/features/debt/components/debt-status';
import { kindLabels, remainingOf, repaidOf } from '@/features/debt/debt.utils';
import { formatCurrency } from '@/lib/utils';
import { m } from '@/paraglide/messages';

import type { Debt } from '@/features/debt/debt.hooks';

export function DebtList({
  debts,
  onOpen,
  onRepay,
}: {
  debts: Debt[];
  onOpen: (debt: Debt) => void;
  onRepay: (debt: Debt) => void;
}) {
  return (
    <Card className="py-0">
      <ul aria-label={m.debts()} className="divide-y">
        {debts.map((debt) => {
          const { id, name, kind, amount } = debt;
          const remaining = remainingOf(debt);
          const isPartlyRepaid = remaining > 0 && remaining < amount;

          return (
            <li key={id} className="relative flex items-center gap-2 p-3 hover:bg-muted/50">
              <div className="min-w-0 flex-1">
                {/* stretched over the row, so that the whole row opens the details */}
                <button
                  type="button"
                  className="block max-w-full cursor-pointer truncate font-medium outline-none after:absolute after:inset-0 focus-visible:underline"
                  onClick={() => onOpen(debt)}
                >
                  {name}
                </button>
                <p className="text-xs text-muted-foreground">
                  {kindLabels[kind]()} · <DebtStatus debt={debt} />
                </p>
                {isPartlyRepaid && (
                  <div className="mt-1 flex max-w-sm flex-col gap-1 text-xs text-muted-foreground">
                    <ProgressBar label={m.debt_repaid()} value={repaidOf(debt)} max={amount} />
                    {m.debt_progress({
                      repaid: formatCurrency(repaidOf(debt)),
                      amount: formatCurrency(amount),
                    })}
                  </div>
                )}
              </div>
              <span className="font-medium whitespace-nowrap tabular-nums">
                {formatCurrency(remaining || amount)}
              </span>
              {remaining > 0 && (
                <Button
                  variant="outline"
                  size="sm"
                  className="relative"
                  aria-label={m.debt_repay_title({ name })}
                  onClick={() => onRepay(debt)}
                >
                  {m.debt_repayment()}
                </Button>
              )}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

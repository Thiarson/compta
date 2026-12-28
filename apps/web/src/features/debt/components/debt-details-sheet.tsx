import { useState } from 'react';
import { PencilIcon, Trash2Icon } from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { DebtStatus } from '@/features/debt/components/debt-status';
import { DeleteRepaymentDialog } from '@/features/debt/components/delete-repayment-dialog';
import { kindLabels, remainingOf } from '@/features/debt/debt.utils';
import { shortDate } from '@/features/scheduled-payment/scheduled-payment.utils';
import { formatCurrency } from '@/lib/utils';
import { m } from '@/paraglide/messages';

import type { Account } from '@/features/account/account.hooks';
import type { Debt, Repayment } from '@/features/debt/debt.hooks';

export function DebtDetailsSheet({
  debt,
  accounts,
  open,
  onOpenChange,
  onEdit,
  onDelete,
}: {
  debt: Debt;
  accounts: Account[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onEdit: (debt: Debt) => void;
  onDelete: (debt: Debt) => void;
}) {
  const [deleteTarget, setDeleteTarget] = useState<Repayment | null>(null);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="overflow-y-auto">
        <SheetHeader>
          <SheetTitle>{debt.name}</SheetTitle>
          <SheetDescription>{debt.note ?? kindLabels[debt.kind]()}</SheetDescription>
        </SheetHeader>
        <div className="flex flex-col gap-4 px-4">
          <div>
            <p className="font-heading text-2xl font-semibold tabular-nums">
              {m.debt_left({ amount: formatCurrency(remainingOf(debt)) })}
            </p>
            <p className="text-muted-foreground">
              <DebtStatus debt={debt} />
            </p>
          </div>
          <h3 className="font-medium">{m.debt_history()}</h3>
          <ul aria-label={m.debt_history()} className="flex flex-col gap-2 tabular-nums">
            <li className="flex justify-between gap-2">
              <span>
                {kindLabels[debt.kind]()} · {shortDate(debt.date)}
              </span>
              {formatCurrency(debt.amount)}
            </li>
            {debt.repayments.map((repayment) => (
              <li key={repayment.id} className="flex items-start gap-2">
                <span className="flex-1">
                  {m.debt_repayment()} · {shortDate(repayment.date)}
                </span>
                <span className="text-right">
                  {formatCurrency(repayment.amount)}
                  {repayment.interest > 0 && (
                    <span className="block text-xs text-muted-foreground">
                      {m.debt_with_interest({ amount: formatCurrency(repayment.interest) })}
                    </span>
                  )}
                </span>
                {/* a deleted account keeps its repayments */}
                {accounts.some(({ id }) => id === repayment.accountId) && (
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    className="text-muted-foreground hover:text-destructive"
                    aria-label={m.debt_repayment_delete_named({ date: shortDate(repayment.date) })}
                    onClick={() => setDeleteTarget(repayment)}
                  >
                    <Trash2Icon />
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </div>
        <SheetFooter>
          <Button variant="outline" onClick={() => onEdit(debt)}>
            <PencilIcon />
            {m.edit()}
          </Button>
          <Button variant="destructive" onClick={() => onDelete(debt)}>
            <Trash2Icon />
            {m.delete()}
          </Button>
        </SheetFooter>
        <DeleteRepaymentDialog
          key={deleteTarget?.id}
          debtId={debt.id}
          repayment={deleteTarget}
          onClose={() => setDeleteTarget(null)}
        />
      </SheetContent>
    </Sheet>
  );
}

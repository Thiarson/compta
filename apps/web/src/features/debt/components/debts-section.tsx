import { useState } from 'react';

import { useAppActions } from '@/components/layout/app-actions';
import { Section } from '@/components/section';
import { Button } from '@/components/ui/button';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { DebtDetailsSheet } from '@/features/debt/components/debt-details-sheet';
import { DebtProgress } from '@/features/debt/components/debt-progress';
import { DebtStatus } from '@/features/debt/components/debt-status';
import { DeleteDebtDialog } from '@/features/debt/components/delete-debt-dialog';
import { EditDebtSheet } from '@/features/debt/components/edit-debt-sheet';
import { isOwedToMe, kindLabels, remainingOf, totalsOf } from '@/features/debt/debt.utils';
import { useFormDialog } from '@/hooks/use-form-dialog';
import { formatCurrency } from '@/lib/utils';
import { m } from '@/paraglide/messages';

import type { Account } from '@/features/account/account.hooks';
import type { Debt } from '@/features/debt/debt.hooks';

export function DebtsSection({ debts, accounts }: { debts: Debt[]; accounts: Account[] }) {
  const [status, setStatus] = useState<'open' | 'paid'>('open');
  const editDialog = useFormDialog<Debt>();
  const detailsSheet = useFormDialog<Debt>();
  const [deleteTarget, setDeleteTarget] = useState<Debt | null>(null);

  const totals = totalsOf(debts);
  const listed = debts.filter((debt) => remainingOf(debt) > 0 === (status === 'open'));
  const groups = [
    {
      title:
        status === 'open'
          ? m.you_are_owed({ amount: formatCurrency(totals.owedToMe) })
          : m.debts_you_lent(),
      debts: listed.filter(isOwedToMe),
    },
    {
      title:
        status === 'open'
          ? m.you_owe({ amount: formatCurrency(totals.iOwe) })
          : m.debts_you_borrowed(),
      debts: listed.filter((debt) => !isOwedToMe(debt)),
    },
  ].filter((group) => group.debts.length > 0);
  // the list is refetched while the sheet is open
  const openedDebt = debts.find(({ id }) => id === detailsSheet.item?.id);

  return (
    <Section
      title={m.debts()}
      action={
        debts.length > 0 && (
          <SegmentedControl
            label={m.debt_status()}
            options={[
              { value: 'open', label: m.debt_open() },
              { value: 'paid', label: m.debt_paid() },
            ]}
            value={status}
            onValueChange={setStatus}
          />
        )
      }
    >
      {groups.length > 0 ? (
        <div className="flex flex-col gap-5">
          {groups.map((group) => (
            <div key={group.title}>
              <h3 className="text-lg font-semibold">{group.title}</h3>
              <ul aria-label={group.title}>
                {group.debts.map((debt) => (
                  <DebtRow key={debt.id} debt={debt} onOpen={() => detailsSheet.show(debt)} />
                ))}
              </ul>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-muted-foreground">
          {status === 'open' ? m.debts_empty_open() : m.debts_empty_paid()}
        </p>
      )}

      {openedDebt && (
        <DebtDetailsSheet
          debt={openedDebt}
          accounts={accounts}
          open={detailsSheet.open}
          onOpenChange={detailsSheet.setOpen}
          onEdit={(debt) => {
            detailsSheet.setOpen(false);
            editDialog.show(debt);
          }}
          onDelete={(debt) => {
            detailsSheet.setOpen(false);
            setDeleteTarget(debt);
          }}
        />
      )}
      {editDialog.item && (
        <EditDebtSheet
          key={`edit-${editDialog.key}`}
          debt={editDialog.item}
          accounts={accounts}
          open={editDialog.open}
          onOpenChange={editDialog.setOpen}
        />
      )}
      <DeleteDebtDialog
        key={`delete-${deleteTarget?.id}`}
        debt={deleteTarget}
        onClose={() => setDeleteTarget(null)}
      />
    </Section>
  );
}

function DebtRow({ debt, onOpen }: { debt: Debt; onOpen: () => void }) {
  const { repay } = useAppActions();
  const { name, kind, amount } = debt;
  const remaining = remainingOf(debt);

  return (
    <li className="flex flex-col gap-2 border-b py-3.5 last:border-0">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <div className="min-w-0 flex-1 max-md:basis-full">
          <button
            type="button"
            className="max-w-full cursor-pointer truncate font-medium underline underline-offset-2 hover:text-primary"
            onClick={onOpen}
          >
            {name}
          </button>
          <p className="text-sm text-muted-foreground">
            {kindLabels[kind]()}, <DebtStatus debt={debt} />
          </p>
        </div>
        <span className="text-right font-semibold tabular-nums max-md:mr-auto">
          {remaining > 0
            ? m.debt_left({ amount: formatCurrency(remaining) })
            : formatCurrency(amount)}
        </span>
        {remaining > 0 && (
          <Button variant="outline" size="row" onClick={() => repay(debt)}>
            {isOwedToMe(debt) ? m.debt_record() : m.repay()} <span className="sr-only">{name}</span>
          </Button>
        )}
      </div>
      {remaining > 0 && <DebtProgress debt={debt} />}
    </li>
  );
}

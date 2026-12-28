import { useState } from 'react';
import { PlusIcon } from 'lucide-react';

import { LoadError } from '@/components/errors/load-error';
import { AppPage } from '@/components/layout/app-page';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DotCalendar } from '@/components/ui/dot-calendar';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Skeleton } from '@/components/ui/skeleton';
import { AddDebtDialog } from '@/features/debt/components/add-debt-dialog';
import { DebtDetailsSheet } from '@/features/debt/components/debt-details-sheet';
import { DebtList } from '@/features/debt/components/debt-list';
import { DeleteDebtDialog } from '@/features/debt/components/delete-debt-dialog';
import { EditDebtDialog } from '@/features/debt/components/edit-debt-dialog';
import { RepayDialog } from '@/features/debt/components/repay-dialog';
import { remainingOf, totalsOf } from '@/features/debt/debt.utils';
import { useDebtsPage } from '@/features/debt/hooks/use-debts-page';
import { FigureCard } from '@/features/scheduled-payment/components/figure-card';
import { useFormDialog } from '@/hooks/use-form-dialog';
import { useIsMobile } from '@/hooks/use-mobile';
import { formatCurrency, toIsoDate } from '@/lib/utils';
import { m } from '@/paraglide/messages';

import type { Debt } from '@/features/debt/debt.hooks';

type Status = 'open' | 'paid';

export function DebtsPage() {
  const { isPending, isError, retry, debts, accounts, categories, activities } = useDebtsPage();
  const [status, setStatus] = useState<Status>('open');
  const [selectedDay, setSelectedDay] = useState<string>();
  const addDialog = useFormDialog();
  const editDialog = useFormDialog<Debt>();
  const repayDialog = useFormDialog<Debt>();
  const detailsSheet = useFormDialog<Debt>();
  const [deleteTarget, setDeleteTarget] = useState<Debt | null>(null);
  const isMobile = useIsMobile();

  const isoToday = toIsoDate(new Date());
  const totals = totalsOf(debts);
  const openDebts = debts.filter((debt) => remainingOf(debt) > 0);
  const debtsWithStatus =
    status === 'open' ? openDebts : debts.filter((debt) => remainingOf(debt) === 0);
  const listedDebts = selectedDay
    ? openDebts.filter(({ dueDate }) => dueDate === selectedDay)
    : debtsWithStatus;
  const emptyMessage = status === 'open' ? m.debts_empty_open() : m.debts_empty_paid();
  // the list is refetched while the sheet is open
  const openedDebt = debts.find(({ id }) => id === detailsSheet.item?.id);

  function changeStatus(next: Status) {
    setStatus(next);
    setSelectedDay(undefined);
  }

  function selectDay(day: string | undefined) {
    setStatus('open');
    setSelectedDay(day);
  }

  const calendar = (
    <DotCalendar
      dots={openDebts.flatMap((debt) =>
        debt.dueDate
          ? {
              date: debt.dueDate,
              isLate: debt.dueDate < isoToday,
              label: m.debt_due({ name: debt.name, amount: formatCurrency(remainingOf(debt)) }),
            }
          : [],
      )}
      selected={selectedDay}
      onSelect={selectDay}
    />
  );

  return (
    <AppPage
      title={m.debts()}
      calendar={isMobile ? undefined : calendar}
      action={
        <Button size="sm" onClick={() => addDialog.show()}>
          <PlusIcon />
          {m.debt_add()}
        </Button>
      }
    >
      {isPending ? (
        <Skeleton className="h-40 rounded-xl" />
      ) : isError ? (
        <LoadError onRetry={retry} />
      ) : (
        <>
          <dl className="grid gap-4 @lg:grid-cols-2">
            <FigureCard label={m.debt_owed_to_me()}>{formatCurrency(totals.owedToMe)}</FigureCard>
            <FigureCard label={m.debt_i_owe()}>{formatCurrency(totals.iOwe)}</FigureCard>
          </dl>
          <div>
            <SegmentedControl
              label={m.debt_status()}
              options={[
                { value: 'open', label: m.debt_open() },
                { value: 'paid', label: m.debt_paid() },
              ]}
              value={status}
              onValueChange={changeStatus}
            />
          </div>
          {isMobile && <Card className="px-4">{calendar}</Card>}
          {listedDebts.length > 0 ? (
            <DebtList debts={listedDebts} onOpen={detailsSheet.show} onRepay={repayDialog.show} />
          ) : (
            <p className="text-muted-foreground">
              {selectedDay ? m.debts_none_that_day() : emptyMessage}
            </p>
          )}
          {selectedDay && (
            <Button
              variant="outline"
              size="sm"
              className="self-start"
              onClick={() => setSelectedDay(undefined)}
            >
              {m.upcoming_show_all()}
            </Button>
          )}
        </>
      )}

      <AddDebtDialog
        key={`add-${addDialog.key}`}
        accounts={accounts}
        categories={categories}
        activities={activities}
        open={addDialog.open}
        onOpenChange={addDialog.setOpen}
      />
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
        <EditDebtDialog
          key={`edit-${editDialog.key}`}
          debt={editDialog.item}
          accounts={accounts}
          open={editDialog.open}
          onOpenChange={editDialog.setOpen}
        />
      )}
      {repayDialog.item && (
        <RepayDialog
          key={`repay-${repayDialog.key}`}
          debt={repayDialog.item}
          accounts={accounts}
          categories={categories}
          activities={activities}
          open={repayDialog.open}
          onOpenChange={repayDialog.setOpen}
        />
      )}
      <DeleteDebtDialog
        key={deleteTarget?.id}
        debt={deleteTarget}
        onClose={() => setDeleteTarget(null)}
      />
    </AppPage>
  );
}

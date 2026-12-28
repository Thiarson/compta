import { useState } from 'react';
import { PlusIcon } from 'lucide-react';

import { LoadError } from '@/components/errors/load-error';
import { AppPage } from '@/components/layout/app-page';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DotCalendar } from '@/components/ui/dot-calendar';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Skeleton } from '@/components/ui/skeleton';
import { DeletePaymentDialog } from '@/features/scheduled-payment/components/delete-payment-dialog';
import { DueAmount } from '@/features/scheduled-payment/components/due-amount';
import { DueLists } from '@/features/scheduled-payment/components/due-lists';
import { FigureCard } from '@/features/scheduled-payment/components/figure-card';
import { PayDialog } from '@/features/scheduled-payment/components/pay-dialog';
import { ScheduledPaymentDialog } from '@/features/scheduled-payment/components/scheduled-payment-dialog';
import { YearlyEstimate } from '@/features/scheduled-payment/components/yearly-estimate';
import { useUpcoming } from '@/features/scheduled-payment/hooks/use-upcoming';
import { groupDues, totalOf } from '@/features/scheduled-payment/scheduled-payment.utils';
import { useFormDialog } from '@/hooks/use-form-dialog';
import { useIsMobile } from '@/hooks/use-mobile';
import { formatCurrency, toIsoDate } from '@/lib/utils';
import { m } from '@/paraglide/messages';

import type { ScheduledPayment } from '@/features/scheduled-payment/scheduled-payment.hooks';

type View = 'days' | 'months';

export function UpcomingPage() {
  const { isPending, isError, retry, payments, accounts, balance, categories, activities } =
    useUpcoming();
  const [view, setView] = useState<View>('days');
  const [selectedDay, setSelectedDay] = useState<string>();
  const formDialog = useFormDialog<ScheduledPayment>();
  const payDialog = useFormDialog<ScheduledPayment>();
  const [deleteTarget, setDeleteTarget] = useState<ScheduledPayment | null>(null);
  const isMobile = useIsMobile();

  const today = new Date();
  const isoToday = toIsoDate(today);
  const dues = groupDues(payments, today);

  function changeView(next: View) {
    setView(next);
    setSelectedDay(undefined);
  }

  function selectDay(day: string | undefined) {
    setView('days');
    setSelectedDay(day);
  }

  const calendar = (
    <DotCalendar
      dots={dues.all.map(({ payment, date }) => {
        const label = { name: payment.name, amount: formatCurrency(payment.amount) };
        const isLate = date < isoToday;
        return { date, isLate, label: isLate ? m.payment_late(label) : m.payment_due(label) };
      })}
      selected={selectedDay}
      onSelect={selectDay}
    />
  );

  return (
    <AppPage
      title={m.upcoming()}
      // on a phone the sidebar is closed, which would hide the dots
      calendar={isMobile ? undefined : calendar}
      action={
        <Button size="sm" onClick={() => formDialog.show()}>
          <PlusIcon />
          {m.payment_add()}
        </Button>
      }
    >
      {isPending ? (
        <Skeleton className="h-40 rounded-xl" />
      ) : isError ? (
        <LoadError onRetry={retry} />
      ) : payments.length === 0 ? (
        <p className="text-muted-foreground">{m.upcoming_empty()}</p>
      ) : (
        <>
          <div>
            <SegmentedControl
              label={m.upcoming_view()}
              options={[
                { value: 'days', label: m.upcoming_30_days() },
                { value: 'months', label: m.upcoming_12_months() },
              ]}
              value={view}
              onValueChange={changeView}
            />
          </div>
          {view === 'months' ? (
            <YearlyEstimate months={dues.months} />
          ) : (
            <>
              <dl className="grid gap-4 @lg:grid-cols-2">
                <FigureCard label={m.upcoming_to_pay()}>
                  <DueAmount {...totalOf([...dues.late, ...dues.soon])} />
                </FigureCard>
                <FigureCard label={m.upcoming_in_accounts()}>
                  <DueAmount amount={balance} isApproximate={false} />
                </FigureCard>
              </dl>
              {isMobile && <Card className="px-4">{calendar}</Card>}
              <DueLists
                dues={dues}
                selectedDay={selectedDay}
                onShowAll={() => setSelectedDay(undefined)}
                onPay={payDialog.show}
                onEdit={formDialog.show}
                onDelete={setDeleteTarget}
              />
            </>
          )}
        </>
      )}

      <ScheduledPaymentDialog
        key={`form-${formDialog.key}`}
        payment={formDialog.item}
        defaultDate={selectedDay ?? isoToday}
        categories={categories}
        activities={activities}
        open={formDialog.open}
        onOpenChange={formDialog.setOpen}
      />
      {payDialog.item && (
        <PayDialog
          key={`pay-${payDialog.key}`}
          payment={payDialog.item}
          accounts={accounts}
          open={payDialog.open}
          onOpenChange={payDialog.setOpen}
        />
      )}
      <DeletePaymentDialog
        key={deleteTarget?.id}
        payment={deleteTarget}
        onClose={() => setDeleteTarget(null)}
      />
    </AppPage>
  );
}

import { useState } from 'react';
import { PlusIcon } from 'lucide-react';

import { LoadError } from '@/components/errors/load-error';
import { Headline } from '@/components/headline';
import { PageHeader } from '@/components/layout/page-header';
import { PageSkeleton } from '@/components/page-skeleton';
import { Button } from '@/components/ui/button';
import { useAccount } from '@/features/account/account.hooks';
import { useActivities } from '@/features/activity/activity.hooks';
import { useCategories } from '@/features/category/category.hooks';
import { AddDebtSheet } from '@/features/debt/components/add-debt-sheet';
import { DebtsSection } from '@/features/debt/components/debts-section';
import { useDebts } from '@/features/debt/debt.hooks';
import { totalsOf } from '@/features/debt/debt.utils';
import { BillsSection } from '@/features/scheduled-payment/components/bills-section';
import { DeletePaymentDialog } from '@/features/scheduled-payment/components/delete-payment-dialog';
import { ScheduledPaymentSheet } from '@/features/scheduled-payment/components/scheduled-payment-sheet';
import { useScheduledPayments } from '@/features/scheduled-payment/scheduled-payment.hooks';
import {
  formatDueAmount,
  groupDues,
  totalOf,
} from '@/features/scheduled-payment/scheduled-payment.utils';
import { useTransactions } from '@/features/transaction/transaction.hooks';
import { balanceOf } from '@/features/transaction/transaction.utils';
import { useFormDialog } from '@/hooks/use-form-dialog';
import { capitalize } from '@/lib/dates';
import { combineQueries } from '@/lib/queries';
import { formatCurrency, toIsoDate } from '@/lib/utils';
import { m } from '@/paraglide/messages';

import type { ScheduledPayment } from '@/features/scheduled-payment/scheduled-payment.hooks';

export function BillsPage() {
  const accountsQuery = useAccount();
  const transactionsQuery = useTransactions();
  const paymentsQuery = useScheduledPayments();
  const debtsQuery = useDebts();
  const categoriesQuery = useCategories();
  const activitiesQuery = useActivities();
  const { isPending, isError, retry } = combineQueries(
    accountsQuery,
    transactionsQuery,
    paymentsQuery,
    debtsQuery,
    categoriesQuery,
    activitiesQuery,
  );
  const billDialog = useFormDialog<ScheduledPayment>();
  const debtDialog = useFormDialog();
  const [deleteTarget, setDeleteTarget] = useState<ScheduledPayment | null>(null);

  const accounts = accountsQuery.data ?? [];
  const categories = categoriesQuery.data ?? [];
  const activities = activitiesQuery.data ?? [];
  const debts = debtsQuery.data ?? [];
  const today = new Date();
  const dues = groupDues(paymentsQuery.data ?? [], debts, today);
  const toPay = totalOf(dues.within30Days);
  const balance = balanceOf(accounts, transactionsQuery.data ?? []);
  const missing = toPay.amount - balance;
  const { iOwe } = totalsOf(debts);

  function headline() {
    if (toPay.amount > 0) {
      return {
        title: capitalize(m.bills_headline({ amount: formatDueAmount(toPay) })),
        text:
          missing > 0
            ? m.bills_not_covered({
                balance: formatCurrency(balance),
                amount: formatCurrency(missing),
              })
            : m.bills_covered({ balance: formatCurrency(balance) }),
      };
    }
    const text = m.accounts_hold({ balance: formatCurrency(balance) });
    if (iOwe > 0) return { title: m.you_owe({ amount: formatCurrency(iOwe) }), text };
    return { title: m.bills_nothing_to_pay(), text };
  }

  return (
    <>
      <PageHeader title={m.bills_and_debts()}>
        <Button variant="outline" onClick={() => debtDialog.show()}>
          <PlusIcon />
          {m.debt_add()}
        </Button>
        <Button variant="outline" onClick={() => billDialog.show()}>
          <PlusIcon />
          {m.payment_add()}
        </Button>
      </PageHeader>

      {isPending ? (
        <PageSkeleton />
      ) : isError ? (
        <LoadError onRetry={retry} />
      ) : (
        <>
          <Headline {...headline()} />
          <div className="flex flex-wrap gap-5 md:gap-6">
            <div className="min-w-0 flex-[1_1_min(400px,100%)]">
              <BillsSection dues={dues} onEdit={billDialog.show} onDelete={setDeleteTarget} />
            </div>
            <div className="min-w-0 flex-[1_1_min(400px,100%)]">
              <DebtsSection debts={debts} accounts={accounts} />
            </div>
          </div>
        </>
      )}

      <ScheduledPaymentSheet
        key={`bill-${billDialog.key}`}
        payment={billDialog.item}
        defaultDate={toIsoDate(today)}
        categories={categories}
        activities={activities}
        open={billDialog.open}
        onOpenChange={billDialog.setOpen}
      />
      <DeletePaymentDialog
        key={`delete-${deleteTarget?.id}`}
        payment={deleteTarget}
        onClose={() => setDeleteTarget(null)}
      />
      <AddDebtSheet
        key={`debt-${debtDialog.key}`}
        accounts={accounts}
        categories={categories}
        activities={activities}
        open={debtDialog.open}
        onOpenChange={debtDialog.setOpen}
      />
    </>
  );
}

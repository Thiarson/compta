import { useCallback, useEffect, useMemo, useState } from 'react';
import { Outlet, useLocation, useRouter } from '@tanstack/react-router';

import { AppActionsContext, type AppActions } from '@/components/layout/app-actions';
import { PhoneBottomNav, PhoneTopBar } from '@/components/layout/phone-nav';
import { Sidebar } from '@/components/layout/sidebar';
import { useAccount } from '@/features/account/account.hooks';
import { useActivities } from '@/features/activity/activity.hooks';
import { useCategories } from '@/features/category/category.hooks';
import { DayPanel } from '@/features/day/components/day-panel';
import { useOpenedDay } from '@/features/day/hooks/use-opened-day';
import { RepaySheet } from '@/features/debt/components/repay-sheet';
import { PayDialog } from '@/features/scheduled-payment/components/pay-dialog';
import { AddTransactionPanel } from '@/features/transaction/components/add-transaction-panel';
import { DeleteTransactionDialog } from '@/features/transaction/components/delete-transaction-dialog';
import { EditTransactionSheet } from '@/features/transaction/components/edit-transaction-sheet';
import { SearchTransactionsDialog } from '@/features/transaction/components/search-transactions-dialog';
import { useSearchShortcut } from '@/features/transaction/hooks/use-search-shortcut';
import { PanelHistoryContext } from '@/hooks/use-close-on-back';
import { useFormDialog } from '@/hooks/use-form-dialog';
import { useIsMobile } from '@/hooks/use-mobile';
import { createPanelHistory } from '@/lib/panel-history';
import { m } from '@/paraglide/messages';

import type { Debt } from '@/features/debt/debt.hooks';
import type { ScheduledPayment } from '@/features/scheduled-payment/scheduled-payment.hooks';
import type { EditableTransaction } from '@/features/transaction/transaction.hooks';

export function AppShell() {
  const router = useRouter();
  const [panelHistory] = useState(() => createPanelHistory(router));
  useEffect(() => panelHistory.start(), [panelHistory]);
  const isMobile = useIsMobile();
  // its own bar is at the bottom
  const hasBottomNav = useLocation({ select: ({ pathname }) => pathname !== '/budget/edit' });
  const accounts = useAccount().data ?? [];
  const categories = useCategories().data;
  const activities = useActivities().data;
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const { openedDay, openDay, closeDay } = useOpenedDay();
  const addPanel = useFormDialog<string>();
  const payDialog = useFormDialog<ScheduledPayment>();
  const repayDialog = useFormDialog<Debt>();
  const [updateTarget, setUpdateTarget] = useState<EditableTransaction | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<EditableTransaction | null>(null);
  const openSearch = useCallback((query = '') => {
    setSearchQuery(query);
    setSearchOpen(true);
  }, []);
  useSearchShortcut(openSearch, accounts.length > 0);

  const { show: showAdd } = addPanel;
  const { show: showPay } = payDialog;
  const { show: showRepay } = repayDialog;
  const actions = useMemo<AppActions>(
    () => ({
      addTransaction: showAdd,
      editTransaction: setUpdateTarget,
      deleteTransaction: setDeleteTarget,
      openDay,
      openSearch,
      pay: showPay,
      repay: showRepay,
    }),
    [openDay, openSearch, showAdd, showPay, showRepay],
  );
  // one panel at a time: the day gives way to what it opens, then comes back
  const isDayCovered =
    searchOpen ||
    addPanel.open ||
    payDialog.open ||
    repayDialog.open ||
    updateTarget !== null ||
    deleteTarget !== null;

  return (
    <PanelHistoryContext value={panelHistory}>
      <AppActionsContext value={actions}>
        <a
          href="#main"
          className="sr-only z-50 rounded-lg bg-background px-4 py-3 font-semibold text-primary focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
        >
          {m.skip_to_content()}
        </a>
        <div className="flex min-h-svh bg-muted max-md:flex-col">
          {isMobile ? <PhoneTopBar openedDay={openedDay} /> : <Sidebar openedDay={openedDay} />}
          <main
            id="main"
            tabIndex={-1}
            className="min-w-0 flex-1 px-[clamp(16px,3vw,48px)] pt-4 pb-8 outline-none md:pt-10 md:pb-14"
          >
            <div className="mx-auto flex max-w-266 flex-col gap-5 md:gap-6">
              <Outlet />
            </div>
          </main>
          {isMobile && hasBottomNav && <PhoneBottomNav />}
        </div>

        <DayPanel date={openedDay} isCovered={isDayCovered} onClose={closeDay} />
        <SearchTransactionsDialog
          initialQuery={searchQuery}
          open={searchOpen}
          onOpenChange={setSearchOpen}
        />

        {accounts.length > 0 && categories && activities && (
          <>
            <AddTransactionPanel
              key={`add-${addPanel.key}`}
              accounts={accounts}
              categories={categories}
              activities={activities}
              defaultDate={addPanel.item}
              open={addPanel.open}
              onOpenChange={addPanel.setOpen}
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
            {repayDialog.item && (
              <RepaySheet
                key={`repay-${repayDialog.key}`}
                debt={repayDialog.item}
                accounts={accounts}
                categories={categories}
                activities={activities}
                open={repayDialog.open}
                onOpenChange={repayDialog.setOpen}
              />
            )}
            <EditTransactionSheet
              key={`update-${updateTarget?.id}`}
              transaction={updateTarget}
              onOpenChange={(open) => !open && setUpdateTarget(null)}
              accounts={accounts}
              categories={categories}
              activities={activities}
            />
            <DeleteTransactionDialog
              key={`delete-${deleteTarget?.id}`}
              transaction={deleteTarget}
              onOpenChange={(open) => !open && setDeleteTarget(null)}
            />
          </>
        )}
      </AppActionsContext>
    </PanelHistoryContext>
  );
}

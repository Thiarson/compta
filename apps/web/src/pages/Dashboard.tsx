import { useState } from 'react';

import { AppSidebar } from '@/components/layout/app-sidebar';
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar';
import { DashboardError } from '@/features/dashboard/components/dashboard-error';
import { DashboardHeader } from '@/features/dashboard/components/dashboard-header';
import { DashboardSkeleton } from '@/features/dashboard/components/dashboard-skeleton';
import { NoAccounts } from '@/features/dashboard/components/no-accounts';
import { useDashboard } from '@/features/dashboard/hooks/use-dashboard';
import { AddTransactionDialog } from '@/features/transaction/components/add-transaction-dialog';
import { DeleteTransactionDialog } from '@/features/transaction/components/delete-transaction-dialog';
import { PeriodFilter } from '@/features/transaction/components/period-filter';
import { PeriodTransactions } from '@/features/transaction/components/period-transactions';
import { SearchTransactionsDialog } from '@/features/transaction/components/search-transactions-dialog';
import { SummaryCards } from '@/features/transaction/components/summary-cards';
import { UpdateTransactionDialog } from '@/features/transaction/components/update-transaction-dialog';
import { useSearchShortcut } from '@/features/transaction/hooks/use-search-shortcut';
import { emptyMessage, periodLabel } from '@/features/transaction/transaction.utils';

import { fromIsoDate } from '@/lib/utils';
import { m } from '@/paraglide/messages';

import type { Transaction } from '@/features/transaction/transaction.hooks';

export function DashboardPage() {
  const {
    isPending,
    isError,
    retry,
    activeAccount,
    transactions,
    summary,
    totalBalance,
    selectedDate,
    selectDay,
    period,
    setPeriod,
    stepPeriod,
    isCurrentPeriod,
    goToCurrentPeriod,
    type,
    setType,
    listedTransactions,
    entryIsoDate,
    addTransaction,
  } = useDashboard();
  const [addTransactionOpen, setAddTransactionOpen] = useState(false);
  const [updateTarget, setUpdateTarget] = useState<Transaction | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Transaction | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  useSearchShortcut(() => setSearchOpen(true), activeAccount !== undefined);
  const label = periodLabel(period, selectedDate);

  return (
    <SidebarProvider>
      <AppSidebar selectedDate={selectedDate} onSelectDate={selectDay} />
      <SidebarInset>
        <h1 className="sr-only">{m.dashboard()}</h1>
        <DashboardHeader
          showActions={activeAccount !== undefined}
          onSearch={() => setSearchOpen(true)}
          onAddTransaction={() => setAddTransactionOpen(true)}
        />
        <div className="flex flex-1 flex-col gap-4 p-4 pt-0">
          {isPending ? (
            <DashboardSkeleton />
          ) : isError ? (
            <DashboardError onRetry={retry} />
          ) : activeAccount ? (
            <>
              <PeriodFilter
                period={period}
                label={label}
                isCurrentPeriod={isCurrentPeriod}
                onPeriodChange={setPeriod}
                onStep={stepPeriod}
                onReset={goToCurrentPeriod}
              />
              <SummaryCards {...summary} totalBalance={totalBalance} showNet={period !== 'all'} />
              <PeriodTransactions
                title={label}
                period={period}
                type={type}
                onTypeChange={setType}
                transactions={listedTransactions}
                emptyMessage={emptyMessage(period, selectedDate, type)}
                onUpdate={setUpdateTarget}
                onDelete={setDeleteTarget}
              />
            </>
          ) : (
            <NoAccounts />
          )}
        </div>
      </SidebarInset>

      {activeAccount && (
        <SearchTransactionsDialog
          open={searchOpen}
          onOpenChange={setSearchOpen}
          accountName={activeAccount.category}
          transactions={transactions}
          onSelect={(transaction) => {
            selectDay(fromIsoDate(transaction.date));
            setType('all');
          }}
        />
      )}

      {activeAccount && (
        <AddTransactionDialog
          open={addTransactionOpen}
          onOpenChange={setAddTransactionOpen}
          defaultAccountId={activeAccount.id}
          onSubmit={addTransaction}
          defaultDate={entryIsoDate}
        />
      )}

      <UpdateTransactionDialog
        key={updateTarget?.id}
        transaction={updateTarget}
        onOpenChange={(open) => !open && setUpdateTarget(null)}
      />

      <DeleteTransactionDialog
        key={deleteTarget?.id}
        transaction={deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        onDeleted={() => setDeleteTarget(null)}
      />
    </SidebarProvider>
  );
}

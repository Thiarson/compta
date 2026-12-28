import { useState } from 'react';

import { LoadError } from '@/components/errors/load-error';
import { AppSidebar } from '@/components/layout/app-sidebar';
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar';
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

import type { EditableTransaction } from '@/features/transaction/transaction.hooks';

export function DashboardPage() {
  const {
    isPending,
    isError,
    retry,
    accounts,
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
    categories,
    categoryId,
    setCategoryId,
    activities,
    activityId,
    setActivityId,
    isFiltered,
    clearFilters,
    listedTransactions,
    entryIsoDate,
    addTransaction,
  } = useDashboard();
  const [addTransactionOpen, setAddTransactionOpen] = useState(false);
  const [updateTarget, setUpdateTarget] = useState<EditableTransaction | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<EditableTransaction | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  useSearchShortcut(() => setSearchOpen(true), activeAccount !== undefined);
  const label = periodLabel(period, selectedDate);

  return (
    <SidebarProvider>
      <AppSidebar />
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
            <LoadError onRetry={retry} />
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
                accountId={activeAccount.id}
                accounts={accounts}
                title={label}
                period={period}
                type={type}
                onTypeChange={setType}
                categories={categories}
                categoryId={categoryId}
                onCategoryChange={setCategoryId}
                activities={activities}
                activityId={activityId}
                onActivityChange={setActivityId}
                showTotals={isFiltered}
                transactions={listedTransactions}
                emptyMessage={
                  isFiltered ? m.search_empty() : emptyMessage(period, selectedDate, type)
                }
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
          account={activeAccount}
          transactions={transactions}
          onSelect={(transaction) => {
            selectDay(fromIsoDate(transaction.date));
            clearFilters();
          }}
        />
      )}

      {activeAccount && (
        <AddTransactionDialog
          open={addTransactionOpen}
          onOpenChange={setAddTransactionOpen}
          accounts={accounts}
          defaultAccountId={activeAccount.id}
          onSubmit={addTransaction}
          defaultDate={entryIsoDate}
          categories={categories}
          activities={activities}
        />
      )}

      <UpdateTransactionDialog
        key={updateTarget?.id}
        transaction={updateTarget}
        onOpenChange={(open) => !open && setUpdateTarget(null)}
        accounts={accounts}
        categories={categories}
        activities={activities}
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

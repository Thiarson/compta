import { useState } from 'react';

import { AppSidebar } from '@/components/layout/app-sidebar';
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar';
import { DashboardError } from '@/features/dashboard/components/dashboard-error';
import { DashboardHeader } from '@/features/dashboard/components/dashboard-header';
import { DashboardSkeleton } from '@/features/dashboard/components/dashboard-skeleton';
import { NoAccounts } from '@/features/dashboard/components/no-accounts';
import { useDashboard } from '@/features/dashboard/hooks/use-dashboard';
import { AddTransactionDialog } from '@/features/transaction/components/add-transaction-dialog';
import { DayTransactions } from '@/features/transaction/components/day-transactions';
import { DeleteTransactionDialog } from '@/features/transaction/components/delete-transaction-dialog';
import { SearchTransactionsDialog } from '@/features/transaction/components/search-transactions-dialog';
import { SummaryCards } from '@/features/transaction/components/summary-cards';
import { useSearchShortcut } from '@/features/transaction/hooks/use-search-shortcut';

import { fromIsoDate } from '@/lib/utils';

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
    setSelectedDate,
    selectedIsoDate,
    dayTransactions,
    addTransaction,
  } = useDashboard();
  const [addTransactionOpen, setAddTransactionOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Transaction | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  useSearchShortcut(() => setSearchOpen(true), activeAccount !== undefined);

  return (
    <SidebarProvider>
      <AppSidebar selectedDate={selectedDate} onSelectDate={setSelectedDate} />
      <SidebarInset>
        <h1 className="sr-only">Dashboard</h1>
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
              <SummaryCards {...summary} totalBalance={totalBalance} />
              <DayTransactions
                date={selectedDate}
                transactions={dayTransactions}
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
          onSelect={(transaction) => setSelectedDate(fromIsoDate(transaction.date))}
        />
      )}

      {activeAccount && (
        <AddTransactionDialog
          open={addTransactionOpen}
          onOpenChange={setAddTransactionOpen}
          defaultAccountId={activeAccount.id}
          onSubmit={addTransaction}
          defaultDate={selectedIsoDate}
        />
      )}

      <DeleteTransactionDialog
        key={deleteTarget?.id}
        transaction={deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        onDeleted={() => setDeleteTarget(null)}
      />
    </SidebarProvider>
  );
}

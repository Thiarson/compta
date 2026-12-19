import * as React from 'react';

import { AddTransactionDialog } from '@/components/add-transaction-dialog';
import { AppSidebar } from '@/components/app-sidebar';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
} from '@/components/ui/breadcrumb';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DeleteTransactionDialog } from '@/components/delete-transaction-dialog';
import { Separator } from '@/components/ui/separator';
import { SidebarInset, SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useAccount } from '@/features/account/account.hooks';
import {
  useCreateTransaction,
  useExportWorkbook,
  useTransactions,
  type Transaction,
} from '@/features/transaction/transaction.hooks';
import { toastApiError } from '@/lib/api-error';
import { cn, formatCurrency, isSameDay, toIsoDate } from '@/lib/utils';
import { useParams } from '@tanstack/react-router';
import {
  ArrowDownCircleIcon,
  ArrowUpCircleIcon,
  DownloadIcon,
  PlusIcon,
  ReceiptTextIcon,
  ScaleIcon,
  Trash2Icon,
  WalletIcon,
} from 'lucide-react';

import type { AddTransactionBody } from '@compta/contracts';

const dayLabelFormatter = new Intl.DateTimeFormat('en-US', {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
});

export default function DashboardPage() {
  const accountsQuery = useAccount();
  const transactionsQuery = useTransactions();
  const { mutate: createTransaction } = useCreateTransaction();
  const { mutate: exportWorkbook, isPending: isExporting } = useExportWorkbook();
  const [addTransactionOpen, setAddTransactionOpen] = React.useState(false);
  const [selectedDate, setSelectedDate] = React.useState(() => new Date());
  const [deleteTransactionTarget, setDeleteTransactionTarget] = React.useState<Transaction | null>(
    null,
  );

  const { accountId } = useParams({ strict: false });

  // The dialog closes on submit, so a failure can only be reported as a toast.
  function addTransaction(body: AddTransactionBody) {
    createTransaction(body, { onError: toastApiError });
  }

  // Show nothing but a skeleton or an error until both loaded.
  const accounts = accountsQuery.data;
  const allTransactions = transactionsQuery.data ?? [];
  const isPending = accountsQuery.isPending || transactionsQuery.isPending;
  const isError = accountsQuery.isError || transactionsQuery.isError;

  function retry() {
    if (accountsQuery.isError) accountsQuery.refetch();
    if (transactionsQuery.isError) transactionsQuery.refetch();
  }

  const hasAccounts = !isPending && !isError && accounts && accounts.length > 0;
  const activeAccount = hasAccounts
    ? (accounts.find((account) => account.id === accountId) ?? accounts[0])
    : undefined;

  const transactions = activeAccount
    ? allTransactions.filter((transaction) => transaction.accountId === activeAccount.id)
    : [];

  const income = transactions
    .filter((transaction) => transaction.type === 'income')
    .reduce((sum, transaction) => sum + transaction.amount, 0);
  const expense = transactions
    .filter((transaction) => transaction.type === 'expense')
    .reduce((sum, transaction) => sum + transaction.amount, 0);
  const balance = income - expense;

  const selectedIsoDate = toIsoDate(selectedDate);
  const isToday = isSameDay(selectedDate, new Date());
  const dayLabel = isToday ? 'Today' : dayLabelFormatter.format(selectedDate);
  const selectedDayTransactions = transactions.filter(
    (transaction) => transaction.date === selectedIsoDate,
  );

  return (
    <SidebarProvider>
      <AppSidebar selectedDate={selectedDate} onSelectDate={setSelectedDate} />
      <SidebarInset>
        <h1 className="sr-only">Dashboard</h1>
        <header className="flex h-16 shrink-0 items-center gap-2 transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-12">
          <div className="flex flex-1 items-center gap-2 px-4">
            <SidebarTrigger className="-ml-1" />
            <Separator orientation="vertical" className="mr-2 data-[orientation=vertical]:h-4" />
            <Breadcrumb>
              <BreadcrumbList>
                <BreadcrumbItem>
                  <BreadcrumbPage>Dashboard</BreadcrumbPage>
                </BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>
            {hasAccounts && (
              <div className="ml-auto flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={isExporting}
                  onClick={() => exportWorkbook(undefined, { onError: toastApiError })}
                >
                  <DownloadIcon />
                  Export
                </Button>
                <Button size="sm" onClick={() => setAddTransactionOpen(true)}>
                  <PlusIcon />
                  Add transaction
                </Button>
              </div>
            )}
          </div>
        </header>
        <div className="flex flex-1 flex-col gap-4 p-4 pt-0">
          {isPending ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Skeleton className="h-28 rounded-xl" />
              <Skeleton className="h-28 rounded-xl" />
              <Skeleton className="h-28 rounded-xl" />
            </div>
          ) : isError ? (
            <Card className="items-center py-16 text-center">
              <CardContent className="flex flex-col items-center gap-2">
                <CardTitle>Couldn&apos;t load your data</CardTitle>
                <CardDescription>Check your connection and try again.</CardDescription>
                <Button variant="outline" onClick={retry}>
                  Try again
                </Button>
              </CardContent>
            </Card>
          ) : hasAccounts ? (
            <>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <Card>
                  <CardHeader>
                    <CardDescription className="flex items-center gap-1.5">
                      <ScaleIcon className="size-4" />
                      Balance
                    </CardDescription>
                    <CardTitle
                      className={cn('text-2xl font-heading', balance < 0 && 'text-destructive')}
                    >
                      {formatCurrency(balance)}
                    </CardTitle>
                  </CardHeader>
                </Card>
                <Card>
                  <CardHeader>
                    <CardDescription className="flex items-center gap-1.5">
                      <ArrowUpCircleIcon className="size-4" />
                      Income
                    </CardDescription>
                    <CardTitle className="text-2xl font-heading">
                      {formatCurrency(income)}
                    </CardTitle>
                  </CardHeader>
                </Card>
                <Card>
                  <CardHeader>
                    <CardDescription className="flex items-center gap-1.5">
                      <ArrowDownCircleIcon className="size-4" />
                      Expense
                    </CardDescription>
                    <CardTitle className="text-2xl font-heading">
                      {formatCurrency(expense)}
                    </CardTitle>
                  </CardHeader>
                </Card>
              </div>

              <Card>
                <CardHeader>
                  <CardTitle>{dayLabel}</CardTitle>
                  <CardDescription>
                    {isToday
                      ? 'Income and expenses recorded today.'
                      : `Income and expenses recorded on ${dayLabelFormatter.format(selectedDate)}.`}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {selectedDayTransactions.length > 0 ? (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Type</TableHead>
                          <TableHead>Description</TableHead>
                          <TableHead className="text-right">Amount</TableHead>
                          <TableHead className="w-10">
                            <span className="sr-only">Actions</span>
                          </TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {selectedDayTransactions.map((transaction) => (
                          <TableRow key={transaction.id} className="group/transaction-row">
                            <TableCell>
                              <Badge
                                variant={
                                  transaction.type === 'income' ? 'secondary' : 'destructive'
                                }
                              >
                                {transaction.type === 'income' ? 'Income' : 'Expense'}
                              </Badge>
                            </TableCell>
                            <TableCell>{transaction.description}</TableCell>
                            <TableCell
                              className={cn(
                                'text-right font-medium',
                                transaction.type === 'income'
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-destructive',
                              )}
                            >
                              {transaction.type === 'income' ? '+' : '-'}
                              {formatCurrency(transaction.amount)}
                            </TableCell>
                            <TableCell>
                              <Button
                                variant="ghost"
                                size="icon-xs"
                                className="text-muted-foreground opacity-0 pointer-coarse:opacity-100 group-hover/transaction-row:opacity-100 hover:text-destructive focus-visible:opacity-100"
                                aria-label="Delete transaction"
                                onClick={() => setDeleteTransactionTarget(transaction)}
                              >
                                <Trash2Icon />
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  ) : (
                    <div className="flex flex-col items-center gap-2 py-8 text-center">
                      <ReceiptTextIcon className="size-8 text-muted-foreground" />
                      <p className="text-sm text-muted-foreground">
                        {isToday
                          ? 'No transactions recorded today yet.'
                          : 'No transactions recorded on this day.'}
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </>
          ) : (
            <Card className="items-center py-16 text-center">
              <CardContent className="flex flex-col items-center gap-2">
                <WalletIcon className="size-8 text-muted-foreground" />
                <CardTitle>No accounts yet</CardTitle>
                <CardDescription>
                  Add your first account from the sidebar to start tracking your finances.
                </CardDescription>
              </CardContent>
            </Card>
          )}
        </div>
      </SidebarInset>

      {hasAccounts && activeAccount && (
        <AddTransactionDialog
          open={addTransactionOpen}
          onOpenChange={setAddTransactionOpen}
          defaultAccountId={activeAccount.id}
          onSubmit={addTransaction}
          defaultDate={selectedIsoDate}
        />
      )}

      <DeleteTransactionDialog
        transaction={deleteTransactionTarget}
        onOpenChange={(open) => {
          if (!open) setDeleteTransactionTarget(null);
        }}
        onDeleted={() => setDeleteTransactionTarget(null)}
      />
    </SidebarProvider>
  );
}

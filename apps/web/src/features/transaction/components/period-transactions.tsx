import { ReceiptTextIcon } from 'lucide-react';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { TransactionTable } from '@/features/transaction/components/transaction-table';
import { describeCount, groupTransactions } from '@/features/transaction/transaction.utils';

import type { Transaction } from '@/features/transaction/transaction.hooks';
import type { Period, TypeFilter } from '@/features/transaction/transaction.utils';

const types: { value: TypeFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'income', label: 'Income' },
  { value: 'expense', label: 'Expense' },
];

export function PeriodTransactions({
  title,
  period,
  type,
  onTypeChange,
  transactions,
  emptyMessage,
  onUpdate,
  onDelete,
}: {
  title: string;
  period: Period;
  type: TypeFilter;
  onTypeChange: (type: TypeFilter) => void;
  transactions: Transaction[];
  emptyMessage: string;
  onUpdate: (transaction: Transaction) => void;
  onDelete: (transaction: Transaction) => void;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <CardTitle>{title}</CardTitle>
          <CardDescription>{describeCount(transactions.length, type)}</CardDescription>
        </div>
        <SegmentedControl
          label="Transaction type"
          options={types}
          value={type}
          onValueChange={onTypeChange}
        />
      </CardHeader>
      <CardContent>
        {transactions.length > 0 ? (
          <TransactionTable
            groups={groupTransactions(transactions, period)}
            // a month's heading doesn't say which day a row is from
            showDates={period === 'year' || period === 'all'}
            onUpdate={onUpdate}
            onDelete={onDelete}
          />
        ) : (
          <div className="flex flex-col items-center gap-2 py-8 text-center">
            <ReceiptTextIcon className="size-8 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">{emptyMessage}</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

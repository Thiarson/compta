import { ReceiptTextIcon } from 'lucide-react';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { TransactionTable } from '@/features/transaction/components/transaction-table';
import { describeDay } from '@/features/transaction/transaction.utils';

import type { Transaction } from '@/features/transaction/transaction.hooks';

export function DayTransactions({
  date,
  transactions,
  onDelete,
}: {
  date: Date;
  transactions: Transaction[];
  onDelete: (transaction: Transaction) => void;
}) {
  const day = describeDay(date);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{day.title}</CardTitle>
        <CardDescription>{day.description}</CardDescription>
      </CardHeader>
      <CardContent>
        {transactions.length > 0 ? (
          <TransactionTable transactions={transactions} onDelete={onDelete} />
        ) : (
          <div className="flex flex-col items-center gap-2 py-8 text-center">
            <ReceiptTextIcon className="size-8 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">{day.emptyMessage}</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

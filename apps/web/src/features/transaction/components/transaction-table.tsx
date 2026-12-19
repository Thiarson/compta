import { Trash2Icon } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { cn, formatCurrency } from '@/lib/utils';

import type { Transaction } from '@/features/transaction/transaction.hooks';

export function TransactionTable({
  transactions,
  onDelete,
}: {
  transactions: Transaction[];
  onDelete: (transaction: Transaction) => void;
}) {
  return (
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
        {transactions.map((transaction) => (
          <TableRow key={transaction.id} className="group/transaction-row">
            <TableCell>
              <Badge variant={transaction.type === 'income' ? 'secondary' : 'destructive'}>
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
                onClick={() => onDelete(transaction)}
              >
                <Trash2Icon />
              </Button>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

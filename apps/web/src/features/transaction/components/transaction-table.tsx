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
import { cn, formatCurrency, fromIsoDate } from '@/lib/utils';

import type { Transaction } from '@/features/transaction/transaction.hooks';
import type { TransactionGroup } from '@/features/transaction/transaction.utils';

const dateFormatter = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });

export function TransactionTable({
  groups,
  showDates,
  onDelete,
}: {
  groups: TransactionGroup[];
  showDates: boolean;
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
      {groups.map((group) => (
        <TableBody key={group.key} className="not-last:border-b">
          {group.label && (
            <TableRow className="bg-muted/50">
              <TableHead colSpan={4} scope="rowgroup" className="h-8 text-xs text-muted-foreground">
                {group.label}
              </TableHead>
            </TableRow>
          )}
          {group.transactions.map((transaction) => (
            <TableRow key={transaction.id} className="group/transaction-row">
              <TableCell>
                <Badge variant={transaction.type === 'income' ? 'secondary' : 'destructive'}>
                  {transaction.type === 'income' ? 'Income' : 'Expense'}
                </Badge>
              </TableCell>
              <TableCell>
                {transaction.description}
                {showDates && (
                  <div className="text-xs text-muted-foreground">
                    {dateFormatter.format(fromIsoDate(transaction.date))}
                  </div>
                )}
              </TableCell>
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
      ))}
    </Table>
  );
}

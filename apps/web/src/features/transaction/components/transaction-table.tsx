import { PencilIcon, Trash2Icon } from 'lucide-react';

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

// hidden until the row is hovered or the button focused; always shown on touch screens
const rowActionClassName =
  'text-muted-foreground opacity-0 pointer-coarse:opacity-100 group-hover/transaction-row:opacity-100 focus-visible:opacity-100';

export function TransactionTable({
  groups,
  showDates,
  onUpdate,
  onDelete,
}: {
  groups: TransactionGroup[];
  showDates: boolean;
  onUpdate: (transaction: Transaction) => void;
  onDelete: (transaction: Transaction) => void;
}) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Type</TableHead>
          <TableHead>Description</TableHead>
          <TableHead className="text-right">Amount</TableHead>
          <TableHead className="w-16">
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
                <div className="flex gap-1">
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    className={cn(rowActionClassName, 'hover:text-foreground')}
                    aria-label="Edit transaction"
                    onClick={() => onUpdate(transaction)}
                  >
                    <PencilIcon />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    className={cn(rowActionClassName, 'hover:text-destructive')}
                    aria-label="Delete transaction"
                    onClick={() => onDelete(transaction)}
                  >
                    <Trash2Icon />
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      ))}
    </Table>
  );
}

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
import { m } from '@/paraglide/messages';
import { getLocale } from '@/paraglide/runtime';

import type { Category } from '@/features/category/category.hooks';
import type { Transaction } from '@/features/transaction/transaction.hooks';
import type { TransactionGroup } from '@/features/transaction/transaction.utils';

const dateFormatter = new Intl.DateTimeFormat(getLocale(), { month: 'short', day: 'numeric' });

// hidden until the row is hovered or the button focused; always shown on touch screens
const rowActionClassName =
  'text-muted-foreground opacity-0 pointer-coarse:opacity-100 group-hover/transaction-row:opacity-100 focus-visible:opacity-100';

const typeColumnClassName = 'max-sm:hidden';

export function TransactionTable({
  groups,
  categories,
  showDates,
  onUpdate,
  onDelete,
}: {
  groups: TransactionGroup[];
  categories: Category[];
  showDates: boolean;
  onUpdate: (transaction: Transaction) => void;
  onDelete: (transaction: Transaction) => void;
}) {
  const categoryNames = new Map(categories.map(({ id, name }) => [id, name]));

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className={typeColumnClassName}>{m.type()}</TableHead>
          <TableHead>{m.category()}</TableHead>
          <TableHead>{m.description()}</TableHead>
          <TableHead className="text-right">{m.amount()}</TableHead>
          <TableHead className="w-16">
            <span className="sr-only">{m.actions()}</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      {groups.map((group) => (
        <TableBody key={group.key} className="not-last:border-b">
          {group.label && (
            <TableRow className="bg-muted/50">
              <TableHead colSpan={5} scope="rowgroup" className="h-8 text-xs text-muted-foreground">
                {group.label}
              </TableHead>
            </TableRow>
          )}
          {group.transactions.map((transaction) => (
            <TableRow key={transaction.id} className="group/transaction-row">
              <TableCell className={typeColumnClassName}>
                <Badge variant={transaction.type === 'income' ? 'secondary' : 'destructive'}>
                  {transaction.type === 'income' ? m.income() : m.expense()}
                </Badge>
              </TableCell>
              <TableCell className="text-muted-foreground">
                {transaction.categoryId === null
                  ? m.category_uncategorized()
                  : categoryNames.get(transaction.categoryId)}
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
                    aria-label={m.transaction_edit()}
                    onClick={() => onUpdate(transaction)}
                  >
                    <PencilIcon />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    className={cn(rowActionClassName, 'hover:text-destructive')}
                    aria-label={m.transaction_delete()}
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

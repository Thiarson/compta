import { PencilIcon, Trash2Icon } from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  isEditable,
  isIncomeOrExpense,
  signedAmount,
  transactionTitle,
  transferLabel,
} from '@/features/transaction/transaction.utils';
import { cn, formatSignedCurrency, fromIsoDate } from '@/lib/utils';
import { m } from '@/paraglide/messages';
import { getLocale } from '@/paraglide/runtime';

import type { Account } from '@/features/account/account.hooks';
import type { Activity } from '@/features/activity/activity.hooks';
import type { Category } from '@/features/category/category.hooks';
import type { EditableTransaction, Transaction } from '@/features/transaction/transaction.hooks';
import type { TransactionGroup } from '@/features/transaction/transaction.utils';

const dateFormatter = new Intl.DateTimeFormat(getLocale(), { month: 'short', day: 'numeric' });

// hidden until the row is hovered or the button focused; always shown on touch screens
const rowActionClassName =
  'text-muted-foreground opacity-0 pointer-coarse:opacity-100 group-hover/transaction-row:opacity-100 focus-visible:opacity-100';

// on phones, the category is shown under the description instead
const categoryColumnClassName = 'max-sm:hidden';

export function TransactionTable({
  accountId,
  accounts,
  groups,
  categories,
  activities,
  showDates,
  onUpdate,
  onDelete,
}: {
  accountId: string;
  accounts: Account[];
  groups: TransactionGroup[];
  categories: Category[];
  activities: Activity[];
  showDates: boolean;
  onUpdate: (transaction: EditableTransaction) => void;
  onDelete: (transaction: EditableTransaction) => void;
}) {
  const categoryNames = new Map(categories.map(({ id, name }) => [id, name]));
  const activityNames = new Map(activities.map(({ id, fullName }) => [id, fullName]));
  const showActivities = activities.length > 0;

  function categoryLabel(transaction: Transaction) {
    if (transaction.type === 'transfer') return transferLabel(transaction, accountId, accounts);
    if (transaction.type === 'debt') return m.debt();
    return transaction.categoryId && categoryNames.get(transaction.categoryId);
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{m.description()}</TableHead>
          {showActivities && <TableHead>{m.activity()}</TableHead>}
          <TableHead className={categoryColumnClassName}>{m.category()}</TableHead>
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
              <TableHead
                colSpan={showActivities ? 5 : 4}
                scope="rowgroup"
                className="h-8 text-xs text-muted-foreground"
              >
                {group.label}
              </TableHead>
            </TableRow>
          )}
          {group.transactions.map((transaction) => (
            // a repayment and its interest have the same id
            <TableRow
              key={`${transaction.id}-${transaction.type}`}
              className="group/transaction-row"
            >
              <TableCell className="max-sm:whitespace-normal">
                {transactionTitle(transaction)}
                {showDates && (
                  <div className="text-xs text-muted-foreground">
                    {dateFormatter.format(fromIsoDate(transaction.date))}
                  </div>
                )}
                {categoryLabel(transaction) && (
                  <div className="text-xs text-muted-foreground sm:hidden">
                    {categoryLabel(transaction)}
                  </div>
                )}
              </TableCell>
              {showActivities && (
                <TableCell className="text-muted-foreground max-sm:whitespace-normal">
                  {transaction.activityId && activityNames.get(transaction.activityId)}
                </TableCell>
              )}
              <TableCell className={cn('text-muted-foreground', categoryColumnClassName)}>
                {categoryLabel(transaction)}
                {isIncomeOrExpense(transaction) && transaction.categoryId === null && (
                  <>
                    <span aria-hidden>–</span>
                    <span className="sr-only">{m.category_uncategorized()}</span>
                  </>
                )}
              </TableCell>
              <TableCell
                className={cn(
                  'text-right font-medium',
                  transaction.type === 'income' && 'text-emerald-700 dark:text-emerald-400',
                  transaction.type === 'expense' && 'text-destructive',
                )}
              >
                {formatSignedCurrency(signedAmount(transaction, accountId))}
              </TableCell>
              <TableCell>
                {isEditable(transaction, accounts) && (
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
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      ))}
    </Table>
  );
}

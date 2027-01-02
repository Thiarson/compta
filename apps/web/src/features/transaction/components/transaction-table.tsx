import { Fragment } from 'react';

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { SignedAmount } from '@/features/transaction/components/signed-amount';
import { TransactionActions } from '@/features/transaction/components/transaction-actions';
import {
  accountLabel,
  categoryNames,
  extraLinesLabel,
  isIncomeOrExpense,
  transactionTitle,
} from '@/features/transaction/transaction.utils';
import { useIsMobile } from '@/hooks/use-mobile';
import { capitalize, formatShortDay } from '@/lib/dates';
import { cn } from '@/lib/utils';
import { m } from '@/paraglide/messages';

import type { Account } from '@/features/account/account.hooks';
import type { Activity } from '@/features/activity/activity.hooks';
import type { Category } from '@/features/category/category.hooks';
import type { Transaction } from '@/features/transaction/transaction.hooks';

// on a phone, these columns are shown under the description instead
const wideClassName = 'max-md:hidden';

export function TransactionTable({
  transactions,
  accounts,
  categories,
  activities,
  withActions = false,
}: {
  // sorted by date
  transactions: Transaction[];
  accounts: Account[];
  categories: Category[];
  activities: Activity[];
  withActions?: boolean;
}) {
  const activityNames = new Map(activities.map(({ id, fullName }) => [id, fullName]));
  const isMobile = useIsMobile();
  const showActivities = activities.length > 0;
  // with a single account, only a transfer has something to say
  const showAccounts = accounts.length > 1 || transactions.some(({ type }) => type === 'transfer');

  function categoryLabel(transaction: Transaction) {
    if (transaction.type === 'transfer') return m.transfer();
    if (transaction.type === 'debt') return m.debt();
    if (!isIncomeOrExpense(transaction)) return '';
    return categoryNames(transaction, categories)
      .map((name) => name ?? m.category_uncategorized())
      .join(', ');
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          {!isMobile && <TableHead>{m.date()}</TableHead>}
          {showActivities && <TableHead className={wideClassName}>{m.activity()}</TableHead>}
          <TableHead>{m.description()}</TableHead>
          <TableHead className={wideClassName}>{m.category()}</TableHead>
          {showAccounts && <TableHead className={wideClassName}>{m.account()}</TableHead>}
          <TableHead className="text-right">{m.amount()}</TableHead>
          {withActions && (
            <TableHead className="w-22 max-[374px]:w-11">
              <span className="sr-only">{m.actions()}</span>
            </TableHead>
          )}
        </TableRow>
      </TableHeader>
      <TableBody>
        {transactions.map((transaction, index) => {
          const { date, activityId } = transaction;
          const isFirstOfDay = transactions[index - 1]?.date !== date;
          const day = capitalize(formatShortDay(date));
          const activity = activityId && activityNames.get(activityId);
          const category = categoryLabel(transaction);
          const extraLines = extraLinesLabel(transaction, categories);
          const account = accountLabel(transaction, accounts);
          const cellClassName = withActions ? 'py-0.5 h-12' : '';

          return (
            // a repayment and its interest have the same id
            <Fragment key={`${transaction.id}-${transaction.type}`}>
              {isMobile && isFirstOfDay && (
                <tr>
                  <th
                    scope="rowgroup"
                    colSpan={3}
                    className="pt-3 text-sm font-semibold text-muted-foreground"
                  >
                    {day}
                  </th>
                </tr>
              )}
              <TableRow>
                {!isMobile && (
                  <TableCell
                    className={cn(cellClassName, 'pr-4 whitespace-nowrap text-muted-foreground')}
                  >
                    {isFirstOfDay ? day : <span className="sr-only">{day}</span>}
                  </TableCell>
                )}
                {showActivities && (
                  <TableCell className={cn(cellClassName, wideClassName)}>{activity}</TableCell>
                )}
                <TableHead scope="row" className={cn(cellClassName, 'wrap-anywhere max-md:py-2.5')}>
                  {transactionTitle(transaction)}
                  {extraLines && (
                    <span className="block text-sm font-normal text-muted-foreground">
                      {extraLines}
                    </span>
                  )}
                  <span className="block text-sm font-normal text-muted-foreground md:hidden">
                    {[activity, category, showAccounts && account].filter(Boolean).join(', ')}
                  </span>
                </TableHead>
                <TableCell className={cn(cellClassName, wideClassName)}>{category}</TableCell>
                {showAccounts && (
                  <TableCell className={cn(cellClassName, wideClassName)}>{account}</TableCell>
                )}
                <TableCell className={cn(cellClassName, 'text-right')}>
                  <SignedAmount transaction={transaction} />
                </TableCell>
                {withActions && (
                  <TableCell className={cellClassName}>
                    <TransactionActions transaction={transaction} accounts={accounts} />
                  </TableCell>
                )}
              </TableRow>
            </Fragment>
          );
        })}
      </TableBody>
    </Table>
  );
}

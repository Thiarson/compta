import { Fragment, useState } from 'react';

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { LinesToggle } from '@/features/transaction/components/lines-toggle';
import { SignedAmount } from '@/features/transaction/components/signed-amount';
import { TransactionActions } from '@/features/transaction/components/transaction-actions';
import {
  accountLabel,
  shortCategoryLabel,
  splitLines,
  transactionTitle,
} from '@/features/transaction/transaction.utils';
import { useIsMobile } from '@/hooks/use-mobile';
import { capitalize, formatShortDay } from '@/lib/dates';
import { cn, formatCurrency } from '@/lib/utils';
import { m } from '@/paraglide/messages';

import type { ReactNode } from 'react';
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
  isOpenedByDefault = () => false,
}: {
  // sorted by date
  transactions: Transaction[];
  accounts: Account[];
  categories: Category[];
  activities: Activity[];
  withActions?: boolean;
  isOpenedByDefault?: (transaction: Transaction) => boolean;
}) {
  const activityNames = new Map(activities.map(({ id, fullName }) => [id, fullName]));
  const isMobile = useIsMobile();
  const showActivities = activities.length > 0;
  // with a single account, only a transfer has something to say
  const showAccounts = accounts.length > 1 || transactions.some(({ type }) => type === 'transfer');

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
              <TransactionRows
                transaction={transaction}
                accounts={accounts}
                categories={categories}
                day={!isMobile && (isFirstOfDay ? day : <span className="sr-only">{day}</span>)}
                activity={activityId ? activityNames.get(activityId) : undefined}
                showActivities={showActivities}
                showAccounts={showAccounts}
                withActions={withActions}
                openedByDefault={isOpenedByDefault(transaction)}
              />
            </Fragment>
          );
        })}
      </TableBody>
    </Table>
  );
}

function TransactionRows({
  transaction,
  accounts,
  categories,
  day,
  activity,
  showActivities,
  showAccounts,
  withActions,
  openedByDefault,
}: {
  transaction: Transaction;
  accounts: Account[];
  categories: Category[];
  day: ReactNode;
  activity?: string;
  showActivities: boolean;
  showAccounts: boolean;
  withActions: boolean;
  openedByDefault: boolean;
}) {
  const [open, setOpen] = useState(openedByDefault);
  const [wasOpenedByDefault, setWasOpenedByDefault] = useState(openedByDefault);
  if (openedByDefault !== wasOpenedByDefault) {
    setWasOpenedByDefault(openedByDefault);
    setOpen(openedByDefault);
  }

  const category = shortCategoryLabel(transaction, categories);
  const account = accountLabel(transaction, accounts);
  const lines = splitLines(transaction, categories);
  const cellClassName = withActions ? 'py-0.5 h-12' : '';
  const lineClassName = 'py-2 text-sm';

  return (
    <>
      <TableRow>
        {day !== false && (
          <TableCell className={cn(cellClassName, 'pr-4 whitespace-nowrap text-muted-foreground')}>
            {day}
          </TableCell>
        )}
        {showActivities && (
          <TableCell className={cn(cellClassName, wideClassName)}>{activity}</TableCell>
        )}
        <TableHead scope="row" className={cn(cellClassName, 'wrap-anywhere max-md:py-2.5')}>
          {transactionTitle(transaction)}
          <span className="block text-sm font-normal text-muted-foreground md:hidden">
            {[activity, category, showAccounts && account].filter(Boolean).join(', ')}
          </span>
          {lines.length > 0 && (
            <LinesToggle transaction={transaction} open={open} onOpenChange={setOpen} />
          )}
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
      {open &&
        lines.map(({ name, category, amount }, index) => (
          <TableRow key={index} className="bg-muted">
            {day !== false && <TableCell className={lineClassName} />}
            {showActivities && <TableCell className={cn(lineClassName, wideClassName)} />}
            <TableCell className={cn(lineClassName, 'pl-5 wrap-anywhere')}>
              {name}
              <span className="block text-muted-foreground md:hidden">{category}</span>
            </TableCell>
            <TableCell className={cn(lineClassName, wideClassName)}>{category}</TableCell>
            {showAccounts && <TableCell className={cn(lineClassName, wideClassName)} />}
            <TableCell className={cn(lineClassName, 'text-right whitespace-nowrap tabular-nums')}>
              {formatCurrency(amount)}
            </TableCell>
            {withActions && <TableCell className={lineClassName} />}
          </TableRow>
        ))}
    </>
  );
}

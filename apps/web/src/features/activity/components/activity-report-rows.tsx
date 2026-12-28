import { useState } from 'react';
import { ChevronRightIcon } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { TableCell, TableRow } from '@/components/ui/table';
import { summarizeTransactions } from '@/features/transaction/transaction.utils';
import { cn, formatCurrency } from '@/lib/utils';
import { m } from '@/paraglide/messages';

import type { Activity } from '@/features/activity/activity.hooks';
import type { ActivityReportResponse } from '@compta/contracts';

const amountClassName = 'text-right tabular-nums';

export function ActivityReportRows({
  activity,
  totals,
  categoryNames,
}: {
  activity: Activity;
  totals: ActivityReportResponse;
  categoryNames: Map<string, string>;
}) {
  const [open, setOpen] = useState(false);
  const { income, expense, balance } = summarizeTransactions(totals);
  const name = activity.isArchived
    ? m.activity_archived_named({ name: activity.name })
    : activity.name;
  const details = totals.toSorted(
    (a, b) => Number(b.type === 'income') - Number(a.type === 'income') || b.amount - a.amount,
  );

  return (
    <>
      <TableRow>
        <TableCell className={cn(activity.parentId !== null && 'pl-8')}>
          <Button
            variant="ghost"
            size="sm"
            aria-expanded={open}
            disabled={totals.length === 0}
            onClick={() => setOpen(!open)}
          >
            <ChevronRightIcon className={cn('transition-transform', open && 'rotate-90')} />
            {name}
          </Button>
        </TableCell>
        <TableCell className={amountClassName}>{formatCurrency(income)}</TableCell>
        <TableCell className={amountClassName}>{formatCurrency(expense)}</TableCell>
        <TableCell
          className={cn(amountClassName, 'font-medium', balance < 0 && 'text-destructive')}
        >
          {formatCurrency(balance)}
        </TableCell>
      </TableRow>
      {open &&
        details.map(({ categoryId, type, amount }) => (
          <TableRow key={`${type}-${categoryId}`} className="text-muted-foreground">
            <TableCell className={activity.parentId === null ? 'pl-12' : 'pl-18'}>
              {categoryId === null ? m.category_uncategorized() : categoryNames.get(categoryId)}
            </TableCell>
            <TableCell className={amountClassName}>
              {type === 'income' && formatCurrency(amount)}
            </TableCell>
            <TableCell className={amountClassName}>
              {type === 'expense' && formatCurrency(amount)}
            </TableCell>
            <TableCell />
          </TableRow>
        ))}
    </>
  );
}

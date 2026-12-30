import { useState } from 'react';
import { ChevronRightIcon } from 'lucide-react';

import { TableCell, TableHead, TableRow } from '@/components/ui/table';
import { isIncomeOrExpense, summarizeTransactions } from '@/features/transaction/transaction.utils';
import { useIsMobile } from '@/hooks/use-mobile';
import { cn, formatCurrency } from '@/lib/utils';
import { m } from '@/paraglide/messages';

import type { ActivityReportResponse } from '@compta/contracts';

const amountClassName = 'text-right whitespace-nowrap tabular-nums';

export function ResultRows({
  name,
  isChild = false,
  lines,
  categoryNames,
}: {
  name: string;
  isChild?: boolean;
  lines: ActivityReportResponse;
  categoryNames: Map<string, string>;
}) {
  const [open, setOpen] = useState(false);
  // too narrow for every column: the income and expenses go under the name
  const isMobile = useIsMobile();
  const { income, expense, balance } = summarizeTransactions(lines);
  const detailClassName = cn('font-normal', isChild ? 'pl-13' : 'pl-7');
  const debt = lines.find(({ type }) => type === 'debt');
  const details = lines
    .filter(isIncomeOrExpense)
    .toSorted(
      (a, b) => Number(b.type === 'income') - Number(a.type === 'income') || b.amount - a.amount,
    );

  return (
    <>
      <TableRow>
        <TableHead scope="row" className={cn('py-1', isChild && 'pl-6')}>
          <button
            type="button"
            aria-expanded={open}
            disabled={lines.length === 0}
            className="flex min-h-11 cursor-pointer items-center gap-2 rounded-md text-left font-semibold disabled:cursor-default"
            onClick={() => setOpen(!open)}
          >
            <ChevronRightIcon
              aria-hidden="true"
              className={cn(
                'size-5 shrink-0 text-muted-foreground transition-transform',
                open && 'rotate-90',
                lines.length === 0 && 'invisible',
              )}
            />
            {name}
          </button>
          {isMobile && (
            <p className="pb-2 pl-7 text-sm font-normal text-muted-foreground tabular-nums">
              {m.flow_in_out({
                income: formatCurrency(income),
                expense: formatCurrency(expense),
              })}
            </p>
          )}
        </TableHead>
        {!isMobile && (
          <>
            <TableCell className={amountClassName}>{formatCurrency(income)}</TableCell>
            <TableCell className={amountClassName}>{formatCurrency(expense)}</TableCell>
          </>
        )}
        <TableCell
          className={cn(amountClassName, 'font-semibold', balance < 0 && 'text-destructive')}
        >
          {formatCurrency(balance)}
        </TableCell>
      </TableRow>
      {open &&
        details.map(({ categoryId, type, amount }) => (
          <TableRow key={`${type}-${categoryId}`} className="bg-muted">
            <TableHead scope="row" className={detailClassName}>
              {categoryId === null ? m.category_uncategorized() : categoryNames.get(categoryId)}
            </TableHead>
            {isMobile ? (
              <TableCell className={amountClassName}>
                {formatCurrency(type === 'income' ? amount : -amount)}
              </TableCell>
            ) : (
              <>
                <TableCell className={amountClassName}>
                  {type === 'income' && formatCurrency(amount)}
                </TableCell>
                <TableCell className={amountClassName}>
                  {type === 'expense' && formatCurrency(amount)}
                </TableCell>
                <TableCell />
              </>
            )}
          </TableRow>
        ))}
      {open &&
        debt &&
        [
          { label: m.activity_report_debts(), amount: debt.amount },
          { label: m.activity_report_left(), amount: balance + debt.amount },
        ].map(({ label, amount }) => (
          <TableRow key={label} className="bg-muted">
            <TableHead scope="row" colSpan={isMobile ? 1 : 3} className={detailClassName}>
              {label}
            </TableHead>
            <TableCell className={amountClassName}>{formatCurrency(amount)}</TableCell>
          </TableRow>
        ))}
    </>
  );
}

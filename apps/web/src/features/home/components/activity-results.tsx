import { AlertText } from '@/components/alert-text';
import { Section } from '@/components/section';
import { Legend } from '@/components/ui/legend';
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { activityName } from '@/features/activity/activity.utils';
import { cn, formatCurrency } from '@/lib/utils';
import { m } from '@/paraglide/messages';

import type { activityResults } from '@/features/activity/activity.utils';

const amountClassName = 'text-right whitespace-nowrap tabular-nums';
// on a phone, the bars say the same
const wideClassName = 'max-md:hidden';

export function ActivityResults({ results }: { results: ReturnType<typeof activityResults> }) {
  const { rows, shared, total } = results;
  const lines = [
    ...rows
      .filter(({ activity }) => activity.parentId === null)
      .map(({ activity, income, expense, balance }) => ({
        key: activity.id,
        name: activityName(activity),
        income,
        expense,
        balance,
        isLosing: balance < 0,
      })),
    ...(shared.lines.length > 0
      ? [{ key: 'shared', name: m.shared_costs(), ...shared, isLosing: false }]
      : []),
  ];
  const highest = Math.max(1, ...lines.flatMap(({ income, expense }) => [income, expense]));

  return (
    <Section
      title={m.activity_results()}
      action={
        <Legend
          items={[
            { label: m.income(), className: 'bg-chart-income' },
            { label: m.expenses(), className: 'bg-chart-expense' },
          ]}
        />
      }
    >
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="md:w-[19%]">{m.activity()}</TableHead>
            <TableHead className="w-[36%] max-[374px]:w-[20%]">
              <span className="max-[374px]:sr-only">{m.income_and_expenses()}</span>
            </TableHead>
            <TableHead className={cn(wideClassName, 'text-right')}>{m.income()}</TableHead>
            <TableHead className={cn(wideClassName, 'text-right')}>{m.expenses()}</TableHead>
            <TableHead className="text-right">{m.result()}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {lines.map(({ key, name, income, expense, balance, isLosing }) => (
            <TableRow key={key}>
              <TableHead scope="row" className="font-semibold">
                {name}
                {isLosing && <AlertText>{m.activity_losing()}</AlertText>}
              </TableHead>
              <TableCell>
                <div
                  role="img"
                  aria-label={m.flow_in_out({
                    income: formatCurrency(income),
                    expense: formatCurrency(expense),
                  })}
                  className="flex flex-col gap-0.5 border-l border-foreground"
                >
                  {[
                    { value: income, className: 'bg-chart-income' },
                    { value: expense, className: 'bg-chart-expense' },
                  ].map(({ value, className }) => (
                    <span
                      key={className}
                      className={cn('h-[11px] rounded-r-sm', className)}
                      style={{ width: `${(value / highest) * 100}%` }}
                    />
                  ))}
                </div>
              </TableCell>
              <TableCell className={cn(amountClassName, wideClassName)}>
                {formatCurrency(income)}
              </TableCell>
              <TableCell className={cn(amountClassName, wideClassName)}>
                {formatCurrency(expense)}
              </TableCell>
              <TableCell
                className={cn(
                  amountClassName,
                  'text-lg font-semibold max-md:text-base',
                  balance < 0 && 'text-destructive',
                )}
              >
                {formatCurrency(balance)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
        <TableFooter>
          <TableRow className="border-0">
            <TableHead scope="row" className="font-semibold">
              {m.total()}
            </TableHead>
            <TableCell />
            <TableCell className={cn(amountClassName, wideClassName)}>
              {formatCurrency(total.income)}
            </TableCell>
            <TableCell className={cn(amountClassName, wideClassName)}>
              {formatCurrency(total.expense)}
            </TableCell>
            <TableCell
              className={cn(
                amountClassName,
                'text-lg max-md:text-base',
                total.balance < 0 && 'text-destructive',
              )}
            >
              {formatCurrency(total.balance)}
            </TableCell>
          </TableRow>
        </TableFooter>
      </Table>
    </Section>
  );
}

import { Section } from '@/components/section';
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { activityName, type activityResults } from '@/features/activity/activity.utils';
import { ResultRows } from '@/features/report/components/result-rows';
import { useIsMobile } from '@/hooks/use-mobile';
import { cn, formatCurrency } from '@/lib/utils';
import { m } from '@/paraglide/messages';

import type { Category } from '@/features/category/category.hooks';

const amountClassName = 'text-right whitespace-nowrap tabular-nums';

export function ResultsByActivity({
  results,
  categories,
}: {
  results: ReturnType<typeof activityResults>;
  categories: Category[];
}) {
  const { rows, shared, total } = results;
  const isMobile = useIsMobile();
  const categoryNames = new Map(categories.map(({ id, name }) => [id, name]));

  return (
    <Section title={m.activity_report()}>
      <p className="text-muted-foreground">{m.activity_report_description()}</p>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{m.activity()}</TableHead>
            {!isMobile && (
              <>
                <TableHead className="text-right">{m.income()}</TableHead>
                <TableHead className="text-right">{m.expenses()}</TableHead>
              </>
            )}
            <TableHead className="text-right">{m.result()}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map(({ activity, lines }) => (
            <ResultRows
              key={activity.id}
              name={activityName(activity)}
              isChild={activity.parentId !== null}
              lines={lines}
              categoryNames={categoryNames}
            />
          ))}
          {shared.lines.length > 0 && (
            <ResultRows
              name={m.shared_costs()}
              lines={shared.lines}
              categoryNames={categoryNames}
            />
          )}
        </TableBody>
        <TableFooter>
          <TableRow className="border-0">
            <TableHead scope="row" className="font-semibold">
              {m.total()}
            </TableHead>
            {!isMobile && (
              <>
                <TableCell className={amountClassName}>{formatCurrency(total.income)}</TableCell>
                <TableCell className={amountClassName}>{formatCurrency(total.expense)}</TableCell>
              </>
            )}
            <TableCell className={cn(amountClassName, total.balance < 0 && 'text-destructive')}>
              {formatCurrency(total.balance)}
            </TableCell>
          </TableRow>
        </TableFooter>
      </Table>
    </Section>
  );
}

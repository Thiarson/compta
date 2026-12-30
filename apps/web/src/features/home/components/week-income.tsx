import { subDays } from 'date-fns';
import { Link } from '@tanstack/react-router';

import { Section } from '@/components/section';
import { sectionLinkClassName } from '@/components/section-link';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { activityFilter } from '@/features/activity/activity.utils';
import { summarizeTransactions } from '@/features/transaction/transaction.utils';
import { useIsMobile } from '@/hooks/use-mobile';
import { formatWeekday, joinList } from '@/lib/dates';
import { formatNumber, toIsoDate } from '@/lib/utils';
import { m } from '@/paraglide/messages';

import type { Activity } from '@/features/activity/activity.hooks';
import type { Transaction } from '@/features/transaction/transaction.hooks';

export function WeekIncome({
  activities,
  transactions,
}: {
  activities: Activity[];
  transactions: Transaction[];
}) {
  const today = new Date();
  const isoToday = toIsoDate(today);
  const count = useIsMobile() ? 3 : 7;
  const days = Array.from({ length: count }, (_, i) => subDays(today, count - 1 - i));
  const rows = activities
    .filter(({ parentId, isArchived }) => parentId === null && !isArchived)
    .map((activity) => {
      const own = transactions.filter(activityFilter(activities, activity.id));
      return {
        activity,
        hasToday: own.some(({ date }) => date === isoToday),
        incomes: days.map((day) => ({
          date: toIsoDate(day),
          income: summarizeTransactions(own.filter(({ date }) => date === toIsoDate(day))).income,
        })),
      };
    });
  const missing = rows.filter(({ hasToday }) => !hasToday).map(({ activity }) => activity.name);

  return (
    <Section
      title={m.week_income({ count })}
      action={
        <Link to="/transactions" className={sectionLinkClassName}>
          {m.see_all_transactions()}
        </Link>
      }
    >
      <Table className="max-[374px]:[&_td]:pr-1.5 max-[374px]:[&_th]:pr-1.5">
        <TableHeader>
          <TableRow>
            <TableHead>{m.activity()}</TableHead>
            {days.map((day, index) => (
              <TableHead
                key={toIsoDate(day)}
                className="text-right whitespace-nowrap max-[374px]:whitespace-normal"
              >
                {index === days.length - 1 ? m.today() : formatWeekday(day)}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map(({ activity, incomes }) => (
            <TableRow key={activity.id}>
              <TableHead scope="row">{activity.name}</TableHead>
              {incomes.map(({ date, income }) => (
                <TableCell key={date} className="text-right whitespace-nowrap tabular-nums">
                  {income > 0 ? (
                    formatNumber(income)
                  ) : (
                    <span className="text-muted-foreground">{m.none()}</span>
                  )}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {missing.length > 0 && (
        <p className="pt-1 text-sm text-muted-foreground">
          {m.nothing_today_for({ names: joinList(missing) })}
        </p>
      )}
    </Section>
  );
}

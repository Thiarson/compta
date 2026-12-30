import { useState } from 'react';
import { EllipsisIcon } from 'lucide-react';

import { Section } from '@/components/section';
import { Bar } from '@/components/ui/bar';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { DueRow } from '@/features/scheduled-payment/components/due-row';
import {
  dueKey,
  formatDueAmount,
  totalOf,
  type Due,
  type groupDues,
} from '@/features/scheduled-payment/scheduled-payment.utils';
import { capitalize, formatDate, formatMonth } from '@/lib/dates';
import { fromIsoDate } from '@/lib/utils';
import { m } from '@/paraglide/messages';

import type { ScheduledPayment } from '@/features/scheduled-payment/scheduled-payment.hooks';

type BillActions = {
  onEdit: (payment: ScheduledPayment) => void;
  onDelete: (payment: ScheduledPayment) => void;
};

export function BillsSection({
  dues,
  ...actions
}: { dues: ReturnType<typeof groupDues> } & BillActions) {
  const [view, setView] = useState<'days' | 'months'>('days');

  if (dues.all.length === 0) {
    return (
      <Section title={m.to_pay()}>
        <p className="text-muted-foreground">{m.upcoming_empty_description()}</p>
      </Section>
    );
  }

  return (
    <Section
      title={m.to_pay()}
      action={
        <SegmentedControl
          label={m.upcoming_view()}
          options={[
            { value: 'days', label: m.upcoming_30_days() },
            { value: 'months', label: m.upcoming_12_months() },
          ]}
          value={view}
          onValueChange={setView}
        />
      }
    >
      {view === 'months' ? (
        <MonthTotals months={dues.months} />
      ) : (
        <div className="flex flex-col gap-5">
          <DueGroup title={m.upcoming_late()} dues={dues.late} {...actions} />
          <DueGroup title={m.this_week()} dues={dues.thisWeek} {...actions} />
          <DueGroup title={m.later()} dues={dues.laterSoon} {...actions} />
          {dues.within30Days.length === 0 && (
            <p className="text-muted-foreground">{m.upcoming_none_soon()}</p>
          )}
          <DueGroup title={m.after_30_days()} dues={dues.later} {...actions} />
        </div>
      )}
    </Section>
  );
}

function DueGroup({ title, dues, onEdit, onDelete }: { title: string; dues: Due[] } & BillActions) {
  if (dues.length === 0) return null;

  return (
    <div>
      <h3 className="text-lg font-semibold">{title}</h3>
      <ul aria-label={title}>
        {dues.map((due) => {
          const { payment, name, date } = due;
          return (
            <DueRow key={dueKey(due)} due={due} withRepeat>
              {payment ? (
                <DropdownMenu>
                  <DropdownMenuTrigger
                    render={
                      <Button
                        variant="ghost"
                        size="icon"
                        className="-ml-2"
                        aria-label={m.payment_more({ name, date: formatDate(date) })}
                      />
                    }
                  >
                    <EllipsisIcon />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-fit">
                    <DropdownMenuItem onClick={() => onEdit(payment)}>{m.edit()}</DropdownMenuItem>
                    <DropdownMenuItem variant="destructive" onClick={() => onDelete(payment)}>
                      {m.delete()}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : (
                // keeps the amounts and buttons in line
                <span className="-ml-2 w-11 shrink-0" />
              )}
            </DueRow>
          );
        })}
      </ul>
    </div>
  );
}

function MonthTotals({ months }: { months: ReturnType<typeof groupDues>['months'] }) {
  const totals = months.map(({ month, dues }) => ({ month, dues, total: totalOf(dues) }));
  const highest = Math.max(...totals.map(({ total }) => total.amount));
  const yearTotal = totalOf(months.flatMap(({ dues }) => dues));

  return (
    <div>
      <h3 className="text-lg font-semibold">
        {capitalize(m.upcoming_12_months_total({ amount: formatDueAmount(yearTotal) }))}
      </h3>
      <ul aria-label={m.upcoming_12_months()}>
        {totals.map(({ month, dues, total }) => (
          <li key={month} className="flex flex-col gap-1.5 border-b py-3 last:border-0">
            <div className="flex justify-between gap-3">
              <span className="font-medium">{formatMonth(fromIsoDate(`${month}-01`))}</span>
              <span className="tabular-nums">{formatDueAmount(total)}</span>
            </div>
            <Bar max={highest} parts={[{ value: total.amount, className: 'bg-to-pay' }]} />
            <p className="text-sm text-muted-foreground">
              {[...new Set(dues.map(({ name }) => name))].join(', ')}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}

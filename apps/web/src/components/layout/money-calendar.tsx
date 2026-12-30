import { useState } from 'react';
import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react';
import { DayButton, DayPicker, type DayButtonProps } from 'react-day-picker';
import { enGB } from 'react-day-picker/locale/en-GB';
import { fr } from 'react-day-picker/locale/fr';

import { useAppActions } from '@/components/layout/app-actions';
import { buttonVariants } from '@/components/ui/button-variants';
import { useDebts } from '@/features/debt/debt.hooks';
import { useScheduledPayments } from '@/features/scheduled-payment/scheduled-payment.hooks';
import { groupDues } from '@/features/scheduled-payment/scheduled-payment.utils';
import { useTransactions } from '@/features/transaction/transaction.hooks';
import { formatDate, formatMonth } from '@/lib/dates';
import { cn, fromIsoDate, toIsoDate } from '@/lib/utils';
import { m } from '@/paraglide/messages';
import { getLocale } from '@/paraglide/runtime';

// a shape for each, so that they don't rely on color
const kinds = [
  {
    name: 'recorded',
    label: m.calendar_recorded,
    className: 'rounded-full bg-current text-recorded',
  },
  {
    name: 'toPay',
    label: m.calendar_to_pay,
    className: 'rounded-full border-2 border-current text-to-pay',
  },
  { name: 'late', label: m.calendar_late, className: 'rounded-[1px] bg-current text-destructive' },
] as const;

const navClassName = cn(
  buttonVariants({ variant: 'ghost', size: 'icon-sm' }),
  'hover:bg-background max-md:size-11',
);

export function MoneyCalendar({
  openedDay,
  onOpenDay,
}: {
  openedDay: string | null;
  onOpenDay?: () => void;
}) {
  const { openDay } = useAppActions();
  const [month, setMonth] = useState(() => new Date());
  const { data: transactions = [] } = useTransactions();
  const { data: payments = [] } = useScheduledPayments();
  const { data: debts = [] } = useDebts();

  const today = new Date();
  const isoToday = toIsoDate(today);
  const dues = groupDues(payments, debts, today).all;
  const days = {
    recorded: new Set(transactions.map(({ date }) => date)),
    toPay: new Set(dues.map(({ date }) => date).filter((date) => date >= isoToday)),
    late: new Set(dues.map(({ date }) => date).filter((date) => date < isoToday)),
  };
  const has = (name: keyof typeof days) => (date: Date) => days[name].has(toIsoDate(date));

  return (
    <div>
      <DayPicker
        mode="single"
        locale={getLocale() === 'fr' ? fr : enGB}
        month={month}
        onMonthChange={setMonth}
        selected={openedDay ? fromIsoDate(openedDay) : undefined}
        onDayClick={(date) => {
          openDay(toIsoDate(date));
          onOpenDay?.();
        }}
        showOutsideDays={false}
        modifiers={{
          recorded: has('recorded'),
          toPay: has('toPay'),
          late: has('late'),
          highlighted: openedDay ? fromIsoDate(openedDay) : today,
        }}
        formatters={{ formatCaption: formatMonth }}
        labels={{
          labelDayButton: (date) =>
            [
              formatDate(toIsoDate(date)),
              ...kinds.filter(({ name }) => has(name)(date)).map(({ label }) => label()),
            ].join(', '),
          labelPrevious: () => m.period_previous({ period: 'month' }),
          labelNext: () => m.period_next({ period: 'month' }),
        }}
        classNames={{
          months: 'relative',
          month_caption: 'flex h-8 max-md:h-11 items-center px-2 text-base font-bold',
          nav: 'absolute top-0 right-0 flex',
          button_previous: navClassName,
          button_next: navClassName,
          month_grid: 'mt-2 w-full table-fixed border-collapse',
          weekday: 'pb-1.5 text-sm font-semibold text-muted-foreground',
          day: 'p-0 pb-px',
        }}
        components={{
          Chevron: ({ orientation }) =>
            orientation === 'left' ? (
              <ChevronLeftIcon className="size-[18px]" />
            ) : (
              <ChevronRightIcon className="size-[18px]" />
            ),
          DayButton: Day,
        }}
      />
      <ul
        aria-label={m.legend()}
        className="mt-1 flex flex-wrap gap-x-3 px-2 text-sm text-muted-foreground"
      >
        {kinds.map(({ name, label, className }) => (
          <li key={name} className="flex items-center gap-1.5">
            <span aria-hidden="true" className={cn('size-2', className)} />
            {label()}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Day({ modifiers, children, className, ...props }: DayButtonProps) {
  const { highlighted, today } = modifiers;

  return (
    <DayButton
      modifiers={modifiers}
      {...props}
      className={cn(
        className,
        'group/day flex h-8 w-full cursor-pointer flex-col items-center justify-center rounded-md text-sm leading-none font-medium hover:bg-background max-md:h-11',
        today && 'bg-background font-bold',
        highlighted && 'bg-primary font-bold text-primary-foreground hover:bg-primary-strong',
      )}
    >
      {children}
      <span className="mt-0.5 flex h-[7px] items-center gap-0.5">
        {kinds
          .filter(({ name }) => modifiers[name])
          .map(({ name, className: dotClassName }) => (
            <span
              key={name}
              className={cn('size-[7px]', dotClassName, highlighted && 'text-primary-foreground')}
            />
          ))}
      </span>
    </DayButton>
  );
}

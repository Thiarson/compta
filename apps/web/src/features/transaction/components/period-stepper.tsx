import { useState } from 'react';
import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  isInPeriod,
  periodLabel,
  shiftDate,
  type PeriodWithDay,
} from '@/features/transaction/transaction.utils';
import { cn, fromIsoDate, toIsoDate } from '@/lib/utils';
import { m } from '@/paraglide/messages';

const resetLabels = { day: m.today, month: m.this_month, year: m.this_year };

export function PeriodStepper({
  period,
  date,
  onChange,
}: {
  period: Exclude<PeriodWithDay, 'all'>;
  date: Date;
  onChange: (date: Date) => void;
}) {
  const today = new Date();

  return (
    <div className="flex items-center gap-1">
      {!isInPeriod(toIsoDate(today), period, date) && (
        <Button variant="text" className="px-2" onClick={() => onChange(today)}>
          {resetLabels[period]()}
        </Button>
      )}
      <Button
        variant="outline"
        size="icon"
        aria-label={m.period_previous({ period })}
        onClick={() => onChange(shiftDate(date, period, -1))}
      >
        <ChevronLeftIcon />
      </Button>
      {period === 'day' ? (
        <DayInput date={date} onChange={onChange} />
      ) : (
        <span
          aria-live="polite"
          className={cn(
            'text-center font-semibold',
            period === 'month' ? 'min-w-34 max-md:min-w-30' : 'min-w-14',
          )}
        >
          {periodLabel(period, date)}
        </span>
      )}
      <Button
        variant="outline"
        size="icon"
        aria-label={m.period_next({ period })}
        onClick={() => onChange(shiftDate(date, period, 1))}
      >
        <ChevronRightIcon />
      </Button>
    </div>
  );
}

function DayInput({ date, onChange }: { date: Date; onChange: (date: Date) => void }) {
  // a date being typed goes through invalid ones, such as the year 0002
  const [draft, setDraft] = useState<string | null>(null);

  return (
    <Input
      type="date"
      aria-label={m.date()}
      required
      min="2000-01-01"
      max="2999-12-31"
      className="min-h-11 w-auto"
      value={draft ?? toIsoDate(date)}
      onChange={({ target }) => {
        setDraft(target.validity.valid ? null : target.value);
        if (target.validity.valid) onChange(fromIsoDate(target.value));
      }}
      onBlur={() => setDraft(null)}
    />
  );
}

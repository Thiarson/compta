import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { m } from '@/paraglide/messages';

import type { Period } from '@/features/transaction/transaction.utils';

const periods: { value: Period; label: () => string }[] = [
  { value: 'day', label: m.period_day },
  { value: 'month', label: m.period_month },
  { value: 'year', label: m.period_year },
  { value: 'all', label: m.period_all },
];

const resetLabels = { day: m.today, month: m.this_month, year: m.this_year };

export function PeriodFilter({
  period,
  label,
  isCurrentPeriod,
  onPeriodChange,
  onStep,
  onReset,
}: {
  period: Period;
  label: string;
  isCurrentPeriod: boolean;
  onPeriodChange: (period: Period) => void;
  onStep: (step: 1 | -1) => void;
  onReset: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <SegmentedControl
        label={m.period()}
        options={periods.map(({ value, label }) => ({ value, label: label() }))}
        value={period}
        onValueChange={onPeriodChange}
      />
      {period !== 'all' && (
        <div className="flex flex-wrap items-center gap-1">
          {!isCurrentPeriod && (
            <Button variant="ghost" size="sm" onClick={onReset}>
              {resetLabels[period]()}
            </Button>
          )}
          <Button
            variant="outline"
            size="icon-sm"
            aria-label={m.period_previous({ period })}
            onClick={() => onStep(-1)}
          >
            <ChevronLeftIcon />
          </Button>
          <span aria-live="polite" className="min-w-44 text-center text-sm font-medium">
            {label}
          </span>
          <Button
            variant="outline"
            size="icon-sm"
            aria-label={m.period_next({ period })}
            onClick={() => onStep(1)}
          >
            <ChevronRightIcon />
          </Button>
        </div>
      )}
    </div>
  );
}

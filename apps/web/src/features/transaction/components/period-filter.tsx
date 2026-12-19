import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { SegmentedControl } from '@/components/ui/segmented-control';

import type { Period } from '@/features/transaction/transaction.utils';

const periods: { value: Period; label: string }[] = [
  { value: 'day', label: 'Day' },
  { value: 'month', label: 'Month' },
  { value: 'year', label: 'Year' },
  { value: 'all', label: 'All time' },
];

const resetLabels = { day: 'Today', month: 'This month', year: 'This year' };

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
        label="Period"
        options={periods}
        value={period}
        onValueChange={onPeriodChange}
      />
      {period !== 'all' && (
        <div className="flex flex-wrap items-center gap-1">
          {!isCurrentPeriod && (
            <Button variant="ghost" size="sm" onClick={onReset}>
              {resetLabels[period]}
            </Button>
          )}
          <Button
            variant="outline"
            size="icon-sm"
            aria-label={`Previous ${period}`}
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
            aria-label={`Next ${period}`}
            onClick={() => onStep(1)}
          >
            <ChevronRightIcon />
          </Button>
        </div>
      )}
    </div>
  );
}

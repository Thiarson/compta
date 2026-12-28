import { SegmentedControl } from '@/components/ui/segmented-control';
import { PeriodStepper } from '@/features/transaction/components/period-stepper';
import { m } from '@/paraglide/messages';

import type { ReactNode } from 'react';
import type { Period } from '@/features/transaction/transaction.utils';

const periods: { value: Period; label: () => string }[] = [
  { value: 'day', label: m.period_day },
  { value: 'month', label: m.period_month },
  { value: 'year', label: m.period_year },
  { value: 'all', label: m.period_all },
];

export function PeriodFilter({
  period,
  label,
  isCurrentPeriod,
  onPeriodChange,
  onStep,
  onReset,
  withDay = true,
  children,
}: {
  period: Period;
  label: string;
  isCurrentPeriod: boolean;
  onPeriodChange: (period: Period) => void;
  onStep: (step: 1 | -1) => void;
  onReset: () => void;
  withDay?: boolean;
  // other filters
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <SegmentedControl
          label={m.period()}
          options={periods
            .filter(({ value }) => withDay || value !== 'day')
            .map(({ value, label }) => ({ value, label: label() }))}
          value={period}
          onValueChange={onPeriodChange}
        />
        {children}
      </div>
      {period !== 'all' && (
        <PeriodStepper
          period={period}
          label={label}
          isCurrentPeriod={isCurrentPeriod}
          onStep={onStep}
          onReset={onReset}
        />
      )}
    </div>
  );
}

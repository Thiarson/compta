import { ItemSelect } from '@/components/item-select';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { PeriodStepper } from '@/features/transaction/components/period-stepper';
import { useIsMobile } from '@/hooks/use-mobile';
import { m } from '@/paraglide/messages';

import type { PeriodWithDay } from '@/features/transaction/transaction.utils';

const labels = {
  day: m.period_day,
  month: m.period_month,
  year: m.period_year,
  all: m.period_all,
};

export function PeriodPicker<Value extends PeriodWithDay>({
  periods,
  period,
  date,
  onPeriodChange,
  onDateChange,
}: {
  periods: readonly Value[];
  period: Value;
  date: Date;
  onPeriodChange: (period: Value) => void;
  onDateChange: (date: Date) => void;
}) {
  const options = periods.map((value) => ({ value, label: labels[value]() }));

  return (
    <>
      {useIsMobile() ? (
        // leaves room for the dates on the same line
        <ItemSelect
          aria-label={m.period()}
          items={options}
          value={period}
          onValueChange={(value) => onPeriodChange(value as Value)}
        />
      ) : (
        <SegmentedControl
          label={m.period()}
          options={options}
          value={period}
          onValueChange={onPeriodChange}
        />
      )}
      {period !== 'all' && <PeriodStepper period={period} date={date} onChange={onDateChange} />}
    </>
  );
}

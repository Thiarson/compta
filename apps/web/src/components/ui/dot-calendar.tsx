import { addYears, endOfYear, max } from 'date-fns';

import { Calendar } from '@/components/ui/calendar';
import { fromIsoDate, toIsoDate } from '@/lib/utils';
import { getLocale } from '@/paraglide/runtime';

export type Dot = { date: string; label: string; isLate: boolean };

const dotClassName =
  "after:pointer-events-none after:absolute after:bottom-0.5 after:left-1/2 after:z-20 after:size-1.5 after:-translate-x-1/2 after:rounded-full after:content-[''] data-[selected=true]:after:bg-primary-foreground";

// A dot marks each day that has something on the current page. Pressing the selected day clears it.
export function DotCalendar({
  dots,
  selected,
  onSelect,
  ...monthProps
}: {
  dots: Dot[];
  selected: string | undefined;
  onSelect: (date: string | undefined) => void;
  // when the page chooses the month shown
  month?: Date;
  onMonthChange?: (month: Date) => void;
}) {
  const dotsOn = (date: Date) => dots.filter((dot) => dot.date === toIsoDate(date));

  return (
    <Calendar
      mode="single"
      captionLayout="dropdown"
      // by default it stops at this year, which would hide later dots
      endMonth={endOfYear(
        max([addYears(new Date(), 1), ...dots.map((dot) => fromIsoDate(dot.date))]),
      )}
      selected={selected ? fromIsoDate(selected) : undefined}
      onSelect={(date) => onSelect(date && toIsoDate(date))}
      modifiers={{
        late: (date) => dotsOn(date).some((dot) => dot.isLate),
        dotted: (date) => dotsOn(date).some((dot) => !dot.isLate),
      }}
      modifiersClassNames={{
        late: `${dotClassName} after:bg-destructive`,
        dotted: `${dotClassName} after:bg-primary`,
      }}
      labels={{
        labelDayButton: (date) =>
          [
            date.toLocaleDateString(getLocale(), { dateStyle: 'full' }),
            ...dotsOn(date).map((dot) => dot.label),
          ].join(', '),
      }}
      className="w-full p-0"
      {...monthProps}
    />
  );
}

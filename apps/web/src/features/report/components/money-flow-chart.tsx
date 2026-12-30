import { useState } from 'react';

import { axisTicks, type FlowBucket } from '@/features/report/money-flow';
import { dateLocale } from '@/lib/dates';
import { cn, formatCurrency } from '@/lib/utils';
import { m } from '@/paraglide/messages';

const tickFormatter = new Intl.NumberFormat(dateLocale, {
  notation: 'compact',
  compactDisplay: 'long',
  maximumFractionDigits: 1,
});

function describe({ name, income, expense }: FlowBucket) {
  const kept = income - expense;
  return m.flow_column({
    name,
    income: formatCurrency(income),
    expense: formatCurrency(expense),
    result:
      kept < 0
        ? m.flow_short({ amount: formatCurrency(-kept) })
        : m.flow_kept({ amount: formatCurrency(kept) }),
  });
}

export function MoneyFlowChart({ buckets }: { buckets: FlowBucket[] }) {
  const [selected, setSelected] = useState<number | null>(null);
  // the latest one with something in it, as the year may not be over
  const lastFilled = buckets.findLastIndex(({ income, expense }) => income > 0 || expense > 0);
  const current = selected ?? lastFilled;

  const ticks = axisTicks(buckets.flatMap(({ income, expense }) => [income, expense]));
  const highest = ticks[ticks.length - 1];
  const percentOf = (value: number) => (value / highest) * 100;

  return (
    <div>
      <p aria-live="polite" className="min-h-6 pb-3 tabular-nums">
        {buckets[current] && describe(buckets[current])}
      </p>
      <div className="overflow-x-auto pt-3">
        <div className="relative flex min-w-155 text-sm text-muted-foreground">
          {/* the axis repeats what each column already says to screen readers */}
          <div aria-hidden="true" className="absolute inset-x-0 top-0 h-55">
            {ticks.map((tick) => (
              <div
                key={tick}
                className={cn(
                  'absolute inset-x-0 h-px',
                  tick === 0 ? 'bg-foreground' : 'bg-border',
                )}
                style={{ bottom: `${percentOf(tick)}%` }}
              />
            ))}
          </div>
          <div aria-hidden="true" className="relative h-55 w-20 shrink-0">
            {ticks.slice(1).map((tick) => (
              <span
                key={tick}
                className="absolute left-0 bg-background pr-2 leading-none whitespace-nowrap"
                style={{ bottom: `${percentOf(tick)}%`, transform: 'translateY(50%)' }}
              >
                {tickFormatter.format(tick)}
                {tick === highest && ' Ar'}
              </span>
            ))}
          </div>
          <div className="relative grid flex-1 auto-cols-fr grid-flow-col">
            {buckets.map((bucket, index) => (
              <button
                key={bucket.name}
                type="button"
                aria-pressed={index === current}
                className={cn(
                  'relative flex min-w-0 cursor-pointer flex-col rounded-t-md -outline-offset-2',
                  // over the lines, which stay visible
                  index === current && 'bg-primary/12 font-semibold text-foreground',
                )}
                onPointerEnter={() => setSelected(index)}
                onFocus={() => setSelected(index)}
                onClick={() => setSelected(index)}
              >
                <span className="sr-only">{describe(bucket)}</span>
                <span className="flex h-55 w-full items-end justify-center gap-0.5 px-1">
                  <Column className="bg-chart-income" height={percentOf(bucket.income)} />
                  <Column className="bg-chart-expense" height={percentOf(bucket.expense)} />
                </span>
                <span aria-hidden="true" className="w-full pt-2 pb-1 text-center whitespace-nowrap">
                  {bucket.label}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function Column({ className, height }: { className: string; height: number }) {
  return (
    <span
      className={cn('w-full max-w-[18px] rounded-t-sm', className)}
      style={{ height: `${height}%` }}
    />
  );
}

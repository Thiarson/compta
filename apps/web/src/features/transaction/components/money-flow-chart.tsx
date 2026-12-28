import { useState } from 'react';

import { axisTicks } from '@/features/transaction/money-flow';
import { cn, formatCurrency } from '@/lib/utils';
import { m } from '@/paraglide/messages';
import { getLocale } from '@/paraglide/runtime';

import type { FlowBucket } from '@/features/transaction/money-flow';

export type FlowView = 'flow' | 'balance';

const compactFormatter = new Intl.NumberFormat(getLocale(), {
  notation: 'compact',
  maximumFractionDigits: 1,
});

const amountText = (amount: number | null) =>
  amount === null ? m.money_flow_unknown() : formatCurrency(amount);

function describe({ name, income, expense, balance }: FlowBucket, view: FlowView) {
  return view === 'flow'
    ? m.money_flow_column({
        name,
        income: formatCurrency(income),
        expense: formatCurrency(expense),
      })
    : m.money_flow_balance_column({ name, balance: amountText(balance) });
}

export function MoneyFlowChart({
  buckets,
  view,
  onOpen,
}: {
  buckets: FlowBucket[];
  view: FlowView;
  onOpen?: (start: Date) => void;
}) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const activeBucket = activeIndex === null ? undefined : buckets[activeIndex];
  const readoutPosition = (((activeIndex ?? 0) + 0.5) / buckets.length) * 100;

  const ticks = axisTicks(
    buckets.flatMap(({ income, expense, balance }) =>
      view === 'flow' ? [income, expense] : [balance ?? 0],
    ),
  );
  const lowest = ticks[0];
  const highest = ticks[ticks.length - 1];
  const percentOf = (value: number) => ((value - lowest) / (highest - lowest)) * 100;

  return (
    <div className="flex gap-2 text-xs text-muted-foreground">
      {/* the axis repeats what each column already says to screen readers */}
      <div aria-hidden="true" className="relative mb-6 h-44 w-10 shrink-0 tabular-nums">
        {ticks.map((tick) => (
          <span
            key={tick}
            className="absolute right-0 translate-y-1/2 leading-none whitespace-nowrap"
            style={{ bottom: `${percentOf(tick)}%` }}
          >
            {compactFormatter.format(tick)}
          </span>
        ))}
      </div>

      <div className="relative h-50 min-w-0 flex-1" onPointerLeave={() => setActiveIndex(null)}>
        <div aria-hidden="true" className="absolute inset-x-0 top-0 h-44">
          {ticks.map((tick) => (
            <div
              key={tick}
              className={cn(
                'absolute inset-x-0 h-px',
                tick === 0 ? 'bg-foreground/30' : 'bg-border',
              )}
              style={{ bottom: `${percentOf(tick)}%` }}
            />
          ))}
        </div>

        <div className="absolute inset-0 grid auto-cols-fr grid-flow-col">
          {buckets.map((bucket, index) => (
            <button
              key={bucket.name}
              type="button"
              aria-label={[describe(bucket, view), onOpen && m.money_flow_open()]
                .filter(Boolean)
                .join('. ')}
              className={cn(
                'flex min-w-0 flex-col rounded-md outline-none hover:bg-foreground/5 focus-visible:ring-[3px] focus-visible:ring-ring/50',
                onOpen ? 'cursor-pointer' : 'cursor-default',
              )}
              onPointerEnter={() => setActiveIndex(index)}
              onFocus={() => setActiveIndex(index)}
              onBlur={() => setActiveIndex(null)}
              onClick={() => {
                // opening replaces the columns, so the readout goes with them
                setActiveIndex(onOpen ? null : index);
                onOpen?.(bucket.start);
              }}
            >
              <span className="flex h-44 w-full items-end justify-center gap-0.5 px-0.5">
                {view === 'flow' && (
                  <>
                    <Bar className="bg-chart-income" height={percentOf(bucket.income)} />
                    <Bar className="bg-chart-expense" height={percentOf(bucket.expense)} />
                  </>
                )}
              </span>
              <span className="flex h-6 w-full items-end justify-center text-[0.65rem] whitespace-nowrap sm:text-xs">
                <span className={cn(bucket.narrowLabel && 'max-sm:hidden')}>{bucket.label}</span>
                {bucket.narrowLabel && <span className="sm:hidden">{bucket.narrowLabel}</span>}
              </span>
            </button>
          ))}
        </div>

        {view === 'balance' && (
          <BalanceLine buckets={buckets} activeIndex={activeIndex} percentOf={percentOf} />
        )}

        {activeBucket && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-0 z-10"
            // shifted by its own share of the width, so that it never leaves the card
            style={{ left: `${readoutPosition}%`, transform: `translateX(-${readoutPosition}%)` }}
          >
            <Readout bucket={activeBucket} view={view} />
          </div>
        )}
      </div>
    </div>
  );
}

function Bar({ className, height }: { className: string; height: number }) {
  return (
    <span
      className={cn('w-full max-w-6 rounded-t-sm', className)}
      style={{ height: `${height}%` }}
    />
  );
}

function BalanceLine({
  buckets,
  activeIndex,
  percentOf,
}: {
  buckets: FlowBucket[];
  activeIndex: number | null;
  percentOf: (value: number) => number;
}) {
  const points = buckets.flatMap(({ balance }, index) =>
    balance === null
      ? []
      : [{ index, x: ((index + 0.5) / buckets.length) * 100, y: percentOf(balance) }],
  );
  const lastPoint = points[points.length - 1];
  const zero = 100 - percentOf(0);
  const line = points.map(({ x, y }) => `${x},${100 - y}`).join(' L');

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-44">
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="absolute inset-0 size-full overflow-visible"
      >
        <path
          d={`M${points[0].x},${zero} L${line} L${lastPoint.x},${zero} Z`}
          className="fill-primary/10"
        />
        <path
          d={`M${line}`}
          className="fill-none stroke-primary stroke-2"
          strokeLinejoin="round"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      {points
        .filter((point) => point.index === activeIndex || point === lastPoint)
        .map(({ index, x, y }) => (
          <span
            key={index}
            className="absolute size-2.5 -translate-x-1/2 translate-y-1/2 rounded-full bg-primary ring-2 ring-card"
            style={{ left: `${x}%`, bottom: `${y}%` }}
          />
        ))}
    </div>
  );
}

function Readout({ bucket, view }: { bucket: FlowBucket; view: FlowView }) {
  const rows =
    view === 'flow'
      ? [
          { label: m.type_income(), amount: bucket.income, color: 'bg-chart-income' },
          { label: m.type_expense(), amount: bucket.expense, color: 'bg-chart-expense' },
        ]
      : [{ label: m.money_flow_balance(), amount: bucket.balance, color: 'bg-primary' }];

  return (
    <div className="rounded-lg bg-popover px-3 py-2 whitespace-nowrap text-popover-foreground shadow-md ring-1 ring-foreground/10">
      <p className="mb-1 text-muted-foreground">{bucket.name}</p>
      {rows.map(({ label, amount, color }) => (
        <p key={label} className="flex items-center gap-1.5">
          <span className={cn('h-0.5 w-3 rounded-full', color)} />
          <span className="font-medium tabular-nums">{amountText(amount)}</span>
          <span className="text-muted-foreground">{label}</span>
        </p>
      ))}
    </div>
  );
}

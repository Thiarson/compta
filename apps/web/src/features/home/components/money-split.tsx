import { formatDueAmount } from '@/features/scheduled-payment/scheduled-payment.utils';
import { cn, formatCurrency } from '@/lib/utils';
import { m } from '@/paraglide/messages';

import type { useMoneyPlan } from '@/features/home/hooks/use-money-plan';

// Wide enough for its label, however small the amount.
const MIN_SHARE = 0.24;

export function MoneySplit({ plan }: { plan: ReturnType<typeof useMoneyPlan> }) {
  const { balance, free, setAside, goalCount, billCount, billTotal, owed } = plan;
  const parts = [
    {
      label: free.amount < 0 ? m.split_missing() : m.split_free(),
      value: free.amount,
      text: formatDueAmount({ ...free, amount: Math.abs(free.amount) }),
      hint: owed > 0 ? m.split_free_hint_debts() : m.split_free_hint(),
      className: 'bg-primary',
    },
    {
      label: m.split_set_aside(),
      value: setAside,
      text: formatCurrency(setAside),
      hint: m.split_set_aside_hint({ count: goalCount }),
      className: 'bg-savings',
    },
    {
      label: m.split_to_pay(),
      value: billTotal.amount,
      text: formatDueAmount(billTotal),
      hint: m.bill_count({ count: billCount }),
      className: 'bg-to-pay',
    },
  ].filter(({ value }, index) => index === 0 || value > 0);

  const total = parts.reduce((sum, { value }) => sum + Math.max(0, value), 0);
  if (parts.length === 1) return null;

  const grow = (value: number) => ({
    flex: `${Math.max(value / total, MIN_SHARE)} 1 0`,
  });

  return (
    <div className="flex flex-col gap-4 tabular-nums">
      <div
        role="img"
        aria-label={m.split_description({
          balance: formatCurrency(balance),
          list: parts.map(({ label, text }) => `${label} ${text}`).join(', '),
        })}
        className="flex h-14 gap-[3px] overflow-hidden rounded-lg max-md:h-10"
      >
        {parts
          .filter(({ value }) => value > 0)
          .map(({ label, value, className }) => (
            <span key={label} className={className} style={{ flex: `${value / total} 1 0` }} />
          ))}
      </div>
      <ul aria-label={m.legend()} className="flex gap-[3px] max-md:flex-col max-md:gap-3">
        {parts.map(({ label, value, text, hint, className }) => (
          <li
            key={label}
            className="min-w-0 max-md:flex max-md:flex-wrap max-md:items-center max-md:justify-between max-md:gap-x-3 md:pr-4"
            style={grow(value)}
          >
            <span className="flex items-baseline gap-2 font-semibold max-md:font-normal">
              {/* what is missing has no part in the bar */}
              {value >= 0 && (
                <span
                  aria-hidden="true"
                  className={cn('size-3 shrink-0 rounded-[3px]', className)}
                />
              )}
              {label}
            </span>
            <span
              className={cn(
                'block text-xl font-semibold whitespace-nowrap max-md:text-base',
                value < 0 && 'text-destructive',
              )}
            >
              {text}
            </span>
            <span className="block text-sm text-muted-foreground max-md:w-full max-md:pl-5">
              {hint}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

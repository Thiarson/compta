import {
  ArrowDownCircleIcon,
  ArrowUpCircleIcon,
  ScaleIcon,
  TrendingDownIcon,
  TrendingUpIcon,
} from 'lucide-react';

import { Card } from '@/components/ui/card';
import { cn, formatCurrency } from '@/lib/utils';
import { m } from '@/paraglide/messages';

import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

const cardClasses = 'gap-1 px-4 max-sm:[--card-spacing:--spacing(3)]';

function BalanceCard({ label, amount }: { label: string; amount: number }) {
  return (
    <Card className={cardClasses}>
      <p className="text-muted-foreground">{label}</p>
      <p
        className={cn(
          'font-heading text-2xl font-semibold whitespace-nowrap tabular-nums @2xl:text-3xl',
          amount < 0 && 'text-destructive',
        )}
      >
        {formatCurrency(amount)}
      </p>
    </Card>
  );
}

function Figure({
  icon: Icon,
  label,
  children,
}: {
  icon: LucideIcon;
  label: string;
  children: ReactNode;
}) {
  return (
    <Card className={cardClasses}>
      <dt className="flex items-center gap-1.5 text-muted-foreground">
        <Icon aria-hidden="true" className="size-4" />
        {label}
      </dt>
      <dd className="font-heading text-xl font-medium whitespace-nowrap tabular-nums @4xl:text-2xl">
        {children}
      </dd>
    </Card>
  );
}

function Net({ amount }: { amount: number }) {
  const Icon = amount < 0 ? TrendingDownIcon : TrendingUpIcon;

  return (
    <span
      className={cn(
        'flex items-center gap-1.5',
        amount > 0 && 'text-emerald-700 dark:text-emerald-400',
        amount < 0 && 'text-red-700 dark:text-red-400',
      )}
    >
      {amount !== 0 && <Icon aria-hidden="true" className="size-5" />}
      {amount > 0 && '+'}
      {formatCurrency(amount)}
    </span>
  );
}

export function SummaryCards({
  balance,
  income,
  expense,
  totalBalance,
  showNet,
}: {
  balance: number;
  income: number;
  expense: number;
  totalBalance?: number;
  showNet: boolean;
}) {
  return (
    <div className="@container flex flex-col gap-4">
      <section
        aria-label={m.balances()}
        className={cn('grid gap-4', totalBalance !== undefined && '@lg:grid-cols-2')}
      >
        {totalBalance !== undefined && (
          <BalanceCard label={m.all_accounts()} amount={totalBalance} />
        )}
        <BalanceCard label={m.current_balance()} amount={balance} />
      </section>
      <dl className={cn('grid gap-4', showNet ? '@2xl:grid-cols-3' : '@2xl:grid-cols-2')}>
        <Figure icon={ArrowUpCircleIcon} label={m.type_income()}>
          {formatCurrency(income)}
        </Figure>
        <Figure icon={ArrowDownCircleIcon} label={m.type_expense()}>
          {formatCurrency(expense)}
        </Figure>
        {showNet && (
          <Figure icon={ScaleIcon} label={m.net()}>
            <Net amount={income - expense} />
          </Figure>
        )}
      </dl>
    </div>
  );
}

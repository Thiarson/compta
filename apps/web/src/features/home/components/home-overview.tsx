import { Link } from '@tanstack/react-router';

import { LoadError } from '@/components/errors/load-error';
import { PageSkeleton } from '@/components/page-skeleton';
import { sectionLinkClassName } from '@/components/section-link';
import { Panel } from '@/components/ui/panel';
import { useIsBusiness } from '@/features/activity/activity.hooks';
import { BusinessResults } from '@/features/home/components/business-results';
import { ComingUp } from '@/features/home/components/coming-up';
import { LatestTransactions } from '@/features/home/components/latest-transactions';
import { MoneySplit } from '@/features/home/components/money-split';
import { MonthBudget } from '@/features/home/components/month-budget';
import { useMoneyPlan } from '@/features/home/hooks/use-money-plan';
import { capitalize, formatDay } from '@/lib/dates';
import { cn, formatCurrency, toIsoDate } from '@/lib/utils';
import { m } from '@/paraglide/messages';

export function HomeOverview() {
  const plan = useMoneyPlan();
  const isBusiness = useIsBusiness();
  const { accounts, balance, dues, owed, owedSoon } = plan;

  if (plan.isPending) return <PageSkeleton />;
  if (plan.isError) return <LoadError onRetry={plan.retry} />;

  return (
    <>
      <Panel className="gap-6 tabular-nums">
        <div className="flex flex-col gap-2">
          <p className="text-muted-foreground max-md:hidden">
            {capitalize(formatDay(toIsoDate(new Date())))}
          </p>
          <h1>
            <span className="block font-sans text-lg font-medium">{m.home_in_accounts()}</span>{' '}
            <span className="block text-5xl leading-[1.1] tracking-[-0.02em] max-md:text-4xl">
              {formatCurrency(balance)}
            </span>
          </h1>
          {accounts.length > 1 && (
            <ul aria-label={m.accounts()} className="flex flex-wrap gap-x-6 gap-y-1">
              {accounts
                .toSorted((a, b) => b.balance - a.balance)
                .map(({ id, name, balance: held }) => (
                  <li key={id}>
                    <span className="text-muted-foreground">{name}</span>{' '}
                    <span className="font-semibold whitespace-nowrap">{formatCurrency(held)}</span>
                  </li>
                ))}
            </ul>
          )}
        </div>
        <MoneySplit plan={plan} />
        {owed > 0 && (
          <div className="flex flex-wrap items-center gap-x-4 border-t pt-3">
            <Link to="/bills" className={cn(sectionLinkClassName, 'text-base')}>
              {m.home_debts({ amount: formatCurrency(owed) })}
            </Link>
            {owedSoon > 0 && (
              <p className="text-muted-foreground">
                {m.home_debts_due({ amount: formatCurrency(owedSoon) })}
              </p>
            )}
          </div>
        )}
      </Panel>

      <div className="flex flex-wrap gap-5 md:gap-6">
        <div className="min-w-0 flex-[3_1_min(440px,100%)]">
          <ComingUp dues={dues} />
        </div>
        <div className="min-w-0 flex-[2_1_min(300px,100%)]">
          <MonthBudget />
        </div>
      </div>

      {isBusiness && <BusinessResults />}

      <LatestTransactions />
    </>
  );
}

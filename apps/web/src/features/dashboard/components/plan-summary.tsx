import { Link } from '@tanstack/react-router';

import { LoadError } from '@/components/errors/load-error';
import { Card } from '@/components/ui/card';
import { ProgressBar } from '@/components/ui/progress-bar';
import { Skeleton } from '@/components/ui/skeleton';
import { isNearLimit } from '@/features/budget/budget.utils';
import { usePlanSummary } from '@/features/dashboard/hooks/use-plan-summary';
import { DueAmount } from '@/features/scheduled-payment/components/due-amount';
import { dueKey, shortDate } from '@/features/scheduled-payment/scheduled-payment.utils';
import { cn, formatCurrency, toIsoDate } from '@/lib/utils';
import { m } from '@/paraglide/messages';

import type { ReactNode } from 'react';
import type { Due } from '@/features/scheduled-payment/scheduled-payment.utils';

const MAX_DUES = 3;

// Covers every account, whichever one is open.
export function PlanSummary() {
  const { isPending, isError, retry, balance, setAside, dues, dueTotal, spending } =
    usePlanSummary();

  return (
    <section aria-labelledby="plan-summary" className="@container flex flex-col gap-2">
      <h2 id="plan-summary" className="text-sm font-medium">
        {m.plan_title()}
      </h2>
      {isPending ? (
        <Skeleton className="h-40 rounded-xl" />
      ) : isError ? (
        <LoadError onRetry={retry} />
      ) : (
        <div className="grid gap-4 @3xl:grid-cols-3">
          <AvailableCard balance={balance} setAside={setAside} dueTotal={dueTotal} />
          <NextPaymentsCard dues={dues} />
          <BudgetCard limit={spending.limit} spent={spending.spent} />
        </div>
      )}
    </section>
  );
}

function AvailableCard({
  balance,
  setAside,
  dueTotal,
}: {
  balance: number;
  setAside: number;
  dueTotal: { amount: number; isApproximate: boolean };
}) {
  const available = balance - setAside - dueTotal.amount;

  return (
    <SummaryCard title={m.plan_available()} to="/projects" linkLabel={m.budget_open_projects()}>
      <Headline isNegative={available < 0}>
        <DueAmount amount={available} isApproximate={dueTotal.isApproximate} />
      </Headline>
      <dl className="flex flex-col gap-1 text-xs">
        <Line label={m.upcoming_in_accounts()}>{formatCurrency(balance)}</Line>
        <Line label={m.project_set_aside()}>{formatCurrency(-setAside)}</Line>
        <Line label={m.plan_due_soon()}>
          <DueAmount amount={-dueTotal.amount} isApproximate={dueTotal.isApproximate} />
        </Line>
      </dl>
    </SummaryCard>
  );
}

function NextPaymentsCard({ dues }: { dues: Due[] }) {
  const isoToday = toIsoDate(new Date());

  return (
    <SummaryCard title={m.plan_next_payments()} to="/upcoming" linkLabel={m.plan_open_upcoming()}>
      {dues.length === 0 ? (
        <p>{m.upcoming_none_soon()}</p>
      ) : (
        <ul aria-label={m.plan_next_payments()} className="flex flex-col gap-2">
          {dues.slice(0, MAX_DUES).map((due) => {
            const isLate = due.date < isoToday;
            return (
              <li key={dueKey(due)} className="flex justify-between gap-2">
                <span className="flex min-w-0 gap-1">
                  <span className="truncate">{due.name}</span>
                  <span
                    className={cn(
                      'whitespace-nowrap',
                      isLate ? 'text-destructive' : 'text-muted-foreground',
                    )}
                  >
                    · {isLate ? m.upcoming_late() : shortDate(due.date)}
                  </span>
                </span>
                <DueAmount amount={due.amount} isApproximate={due.isApproximate} />
              </li>
            );
          })}
        </ul>
      )}
    </SummaryCard>
  );
}

function BudgetCard({ limit, spent }: { limit: number; spent: number }) {
  const left = limit - spent;
  const isOver = left < 0;

  return (
    <SummaryCard
      title={isOver ? m.budget_over() : m.plan_budget_left()}
      to="/budget"
      linkLabel={m.plan_open_budget()}
    >
      {limit === 0 ? (
        <p>{m.plan_no_budget()}</p>
      ) : (
        <>
          <Headline isNegative={isOver}>{formatCurrency(Math.abs(left))}</Headline>
          <ProgressBar
            label={m.plan_budget_spent()}
            value={spent}
            max={limit}
            isNear={isNearLimit(spent, limit)}
            isOver={isOver}
          />
          <p className="text-xs text-muted-foreground tabular-nums">
            {m.budget_spent_of({ spent: formatCurrency(spent), limit: formatCurrency(limit) })}
          </p>
        </>
      )}
    </SummaryCard>
  );
}

function SummaryCard({
  title,
  to,
  linkLabel,
  children,
}: {
  title: string;
  to: '/projects' | '/upcoming' | '/budget';
  linkLabel: string;
  children: ReactNode;
}) {
  return (
    <Card className="gap-2 px-4">
      <h3 className="text-muted-foreground">{title}</h3>
      <div className="flex flex-1 flex-col gap-2">{children}</div>
      <Link to={to} className="self-start text-xs underline underline-offset-4">
        {linkLabel}
      </Link>
    </Card>
  );
}

function Headline({ isNegative, children }: { isNegative: boolean; children: ReactNode }) {
  return (
    <p
      className={cn(
        'font-heading text-2xl font-semibold tabular-nums',
        isNegative && 'text-destructive',
      )}
    >
      {children}
    </p>
  );
}

function Line({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-2">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="whitespace-nowrap tabular-nums">{children}</dd>
    </div>
  );
}

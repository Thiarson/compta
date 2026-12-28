import { ChevronRightIcon } from 'lucide-react';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DueAmount } from '@/features/scheduled-payment/components/due-amount';
import { FigureCard } from '@/features/scheduled-payment/components/figure-card';
import {
  ESTIMATED_MONTHS,
  dueKey,
  shortDate,
  totalOf,
} from '@/features/scheduled-payment/scheduled-payment.utils';
import { periodLabel } from '@/features/transaction/transaction.utils';
import { fromIsoDate } from '@/lib/utils';
import { m } from '@/paraglide/messages';

import type { Due } from '@/features/scheduled-payment/scheduled-payment.utils';

export function YearlyEstimate({ months }: { months: { month: string; dues: Due[] }[] }) {
  const total = totalOf(months.flatMap(({ dues }) => dues));
  const highest = Math.max(...months.map(({ dues }) => totalOf(dues).amount));

  return (
    <>
      <dl className="grid gap-4 @lg:grid-cols-2">
        <FigureCard label={m.estimate_total()}>
          <DueAmount {...total} />
        </FigureCard>
        <FigureCard label={m.estimate_average()}>
          <DueAmount {...total} amount={Math.round(total.amount / ESTIMATED_MONTHS)} />
        </FigureCard>
      </dl>
      <Card>
        <CardHeader>
          <CardTitle level={2}>{m.estimate_by_month()}</CardTitle>
          <CardDescription>{m.estimate_description()}</CardDescription>
        </CardHeader>
        <CardContent>
          <ul aria-label={m.estimate_by_month()} className="divide-y">
            {months.map(({ month, dues }) => (
              <li key={month}>
                <EstimatedMonth month={month} dues={dues} highest={highest} />
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </>
  );
}

function EstimatedMonth({ month, dues, highest }: { month: string; dues: Due[]; highest: number }) {
  const total = totalOf(dues);
  const label = periodLabel('month', fromIsoDate(`${month}-01`));

  if (dues.length === 0) {
    return (
      <div className="flex justify-between gap-2 py-2 pl-6 text-muted-foreground">
        {label}
        <DueAmount {...total} />
      </div>
    );
  }

  return (
    <details className="group">
      <summary className="flex cursor-pointer list-none items-center gap-2 rounded-md py-2 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden">
        <ChevronRightIcon
          aria-hidden="true"
          className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90"
        />
        <span className="flex min-w-0 flex-1 flex-col gap-1.5">
          <span className="flex justify-between gap-2">
            {label}
            <span className="font-medium">
              <DueAmount {...total} />
            </span>
          </span>
          <span
            aria-hidden="true"
            className="h-2 rounded-r bg-primary"
            style={{ width: `${(total.amount / highest) * 100}%` }}
          />
        </span>
      </summary>
      <ul className="flex flex-col gap-1 pb-3 pl-6 text-muted-foreground">
        {dues.map((due) => (
          <li key={dueKey(due)} className="flex justify-between gap-2">
            <span className="min-w-0 truncate">
              {shortDate(due.date)} · {due.name}
            </span>
            <DueAmount amount={due.amount} isApproximate={due.isApproximate} />
          </li>
        ))}
      </ul>
    </details>
  );
}

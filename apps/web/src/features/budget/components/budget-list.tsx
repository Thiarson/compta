import { TriangleAlertIcon } from 'lucide-react';

import { Card } from '@/components/ui/card';
import { ProgressBar } from '@/components/ui/progress-bar';
import { DueNote } from '@/features/budget/components/due-note';
import { isNearLimit } from '@/features/budget/budget.utils';
import { formatCurrency } from '@/lib/utils';
import { m } from '@/paraglide/messages';

type BudgetRow = { categoryId: string | null; spent: number; due: number; limit?: number };

export function BudgetList({
  title,
  rows,
  nameOf,
  onOpen,
}: {
  title: string;
  rows: BudgetRow[];
  nameOf: (categoryId: string | null) => string;
  onOpen: (categoryId: string | null) => void;
}) {
  if (rows.length === 0) return null;

  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-sm font-medium text-muted-foreground">{title}</h2>
      <Card className="py-0">
        <ul aria-label={title} className="divide-y">
          {rows.map(({ categoryId, spent, due, limit }) => (
            <li
              key={categoryId}
              className="relative flex flex-col gap-1.5 p-3 tabular-nums hover:bg-muted/50"
            >
              <div className="flex items-baseline justify-between gap-2">
                {/* stretched over the row, so that the whole row opens the expenses */}
                <button
                  type="button"
                  className="cursor-pointer truncate font-medium outline-none after:absolute after:inset-0 focus-visible:underline"
                  onClick={() => onOpen(categoryId)}
                >
                  {nameOf(categoryId)}
                </button>
                {limit === undefined ? (
                  <span className="font-medium whitespace-nowrap">{formatCurrency(spent)}</span>
                ) : (
                  <AmountLeft spent={spent} limit={limit} />
                )}
              </div>
              {limit !== undefined && (
                <>
                  <ProgressBar
                    label={m.budget_spent_on({ name: nameOf(categoryId) })}
                    value={spent}
                    max={limit}
                    isNear={isNearLimit(spent, limit)}
                    isOver={spent > limit}
                  />
                  <p className="text-xs text-muted-foreground">
                    {m.budget_spent_of({
                      spent: formatCurrency(spent),
                      limit: formatCurrency(limit),
                    })}
                  </p>
                </>
              )}
              {due > 0 && (
                <div className="text-xs">
                  <DueNote due={due} left={limit === undefined ? undefined : limit - spent} />
                </div>
              )}
            </li>
          ))}
        </ul>
      </Card>
    </section>
  );
}

function AmountLeft({ spent, limit }: { spent: number; limit: number }) {
  const left = limit - spent;

  if (isNearLimit(spent, limit)) {
    return (
      <span className="flex items-center gap-1 text-right font-medium text-amber-700 dark:text-amber-400">
        <TriangleAlertIcon aria-hidden="true" className="size-4 shrink-0" />
        {m.budget_amount_near({ amount: formatCurrency(left) })}
      </span>
    );
  }

  if (left >= 0) {
    return (
      <span className="font-medium whitespace-nowrap">
        {m.budget_amount_left({ amount: formatCurrency(left) })}
      </span>
    );
  }

  return (
    <span className="flex items-center gap-1 font-medium whitespace-nowrap text-destructive">
      <TriangleAlertIcon aria-hidden="true" className="size-4" />
      {m.budget_amount_over({ amount: formatCurrency(-left) })}
    </span>
  );
}

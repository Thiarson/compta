import { Link } from '@tanstack/react-router';

import { Section } from '@/components/section';
import { Bar } from '@/components/ui/bar';
import { Legend } from '@/components/ui/legend';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { BudgetStatus } from '@/features/budget/components/budget-status';
import { NONE } from '@/features/transaction/transaction.search';
import { formatCurrency } from '@/lib/utils';
import { m } from '@/paraglide/messages';

import type { summarizeSpending } from '@/features/budget/budget.utils';
import type { Category } from '@/features/category/category.hooks';

const stillToPay = (due: number) =>
  due > 0 && (
    <span className="block text-sm font-normal text-muted-foreground">
      {m.amount_still_to_pay({ amount: formatCurrency(due) })}
    </span>
  );

export function SpendingTable({
  spending,
  categories,
  month,
}: {
  spending: ReturnType<typeof summarizeSpending>;
  categories: Category[];
  month: string;
}) {
  const { planned, unplanned } = spending;

  const categoryLink = (categoryId: string | null) => (
    <Link
      to="/transactions"
      search={{ month, type: 'expense', category: categoryId ?? NONE }}
      className="underline underline-offset-2 hover:text-primary"
    >
      {categories.find(({ id }) => id === categoryId)?.name ?? m.category_uncategorized()}
    </Link>
  );

  return (
    <Section
      title={m.spending()}
      action={
        planned.length > 0 && (
          <Legend
            items={[
              { label: m.budget_spent(), className: 'bg-primary' },
              { label: m.budget_still_to_pay(), className: 'bg-still-to-pay' },
            ]}
          />
        )
      }
    >
      {planned.length > 0 && (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="max-md:w-[34%]">{m.category()}</TableHead>
              <TableHead className="md:w-[42%]">{m.budget_spent()}</TableHead>
              <TableHead className="text-right">{m.budget_left_column()}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {planned.map(({ categoryId, spent, due, limit }) => {
              const progress = m.budget_spent_of({
                spent: formatCurrency(spent),
                limit: formatCurrency(limit),
              });
              return (
                <TableRow key={categoryId}>
                  <TableHead scope="row" className="wrap-anywhere">
                    {categoryLink(categoryId)}
                  </TableHead>
                  <TableCell>
                    <Bar
                      max={limit}
                      parts={[
                        {
                          value: spent,
                          className: spent > limit ? 'bg-destructive' : 'bg-primary',
                        },
                        {
                          value: Math.min(due, Math.max(0, limit - spent)),
                          className: 'bg-still-to-pay',
                        },
                      ]}
                    />
                    <span className="mt-1.5 block text-sm text-muted-foreground tabular-nums">
                      {progress}
                    </span>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    <span className="inline-flex">
                      <BudgetStatus spent={spent} limit={limit} />
                    </span>
                    {stillToPay(due)}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
      {unplanned.length > 0 && (
        <section aria-label={m.budget_unplanned()} className="pt-3">
          <h3 className="text-lg font-semibold">{m.budget_unplanned()}</h3>
          <ul aria-label={m.budget_unplanned()}>
            {unplanned.map(({ categoryId, spent, due }) => (
              <li
                key={categoryId}
                className="flex justify-between gap-3 border-b py-[11px] font-medium last:border-0"
              >
                {categoryLink(categoryId)}
                <span className="text-right tabular-nums">
                  {formatCurrency(spent)}
                  {stillToPay(due)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </Section>
  );
}

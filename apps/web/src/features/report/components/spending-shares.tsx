import { Link } from '@tanstack/react-router';

import { Section } from '@/components/section';
import { Bar } from '@/components/ui/bar';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { categoryShares } from '@/features/report/category-shares';
import { NONE } from '@/features/transaction/transaction.search';
import { dateLocale } from '@/lib/dates';
import { formatCurrency } from '@/lib/utils';
import { m } from '@/paraglide/messages';

import type { Category } from '@/features/category/category.hooks';
import type { Transaction } from '@/features/transaction/transaction.hooks';
import type { TransactionSearch } from '@/features/transaction/transaction.search';

const percentFormatter = new Intl.NumberFormat(dateLocale, { style: 'percent' });

export function SpendingShares({
  transactions,
  categories,
  period,
  month,
}: {
  transactions: Transaction[];
  categories: Category[];
} & Pick<TransactionSearch, 'period' | 'month'>) {
  const { categories: shares, rest } = categoryShares(transactions);
  if (shares.length === 0) return null;

  const rows = [
    ...shares.map(({ categoryId, ...share }) => ({
      key: String(categoryId),
      name: (
        <Link
          to="/transactions"
          search={{ period, month, type: 'expense', category: categoryId ?? NONE }}
          className="underline underline-offset-2 hover:text-primary"
        >
          {categories.find(({ id }) => id === categoryId)?.name ?? m.category_uncategorized()}
        </Link>
      ),
      ...share,
    })),
    ...(rest ? [{ key: 'rest', name: m.everything_else(), ...rest }] : []),
  ];
  const largest = Math.max(...rows.map(({ amount }) => amount));

  return (
    <Section title={m.where_money_went()}>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-[28%] max-md:w-[32%]">{m.category()}</TableHead>
            <TableHead colSpan={2}>{m.share_of_expenses()}</TableHead>
            <TableHead className="text-right">{m.amount()}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map(({ key, name, amount, share }) => (
            <TableRow key={key}>
              <TableHead scope="row" className="wrap-anywhere">
                {name}
              </TableHead>
              <TableCell className="w-[42%] max-md:w-[26%]">
                <Bar
                  size="md"
                  max={largest}
                  parts={[
                    { value: amount, className: key === 'rest' ? 'bg-field' : 'bg-chart-expense' },
                  ]}
                />
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {share < 0.01 ? '< 1%' : percentFormatter.format(share)}
              </TableCell>
              <TableCell className="text-right whitespace-nowrap tabular-nums">
                {formatCurrency(amount)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Section>
  );
}

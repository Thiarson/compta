import { ReceiptTextIcon } from 'lucide-react';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { CategorySelect } from '@/features/category/components/category-select';
import { TransactionTable } from '@/features/transaction/components/transaction-table';
import { describeCount, groupTransactions } from '@/features/transaction/transaction.utils';
import { m } from '@/paraglide/messages';

import type { Category } from '@/features/category/category.hooks';
import type { Transaction } from '@/features/transaction/transaction.hooks';
import type { Period, TypeFilter } from '@/features/transaction/transaction.utils';

const types: { value: TypeFilter; label: () => string }[] = [
  { value: 'all', label: m.type_all },
  { value: 'income', label: m.type_income },
  { value: 'expense', label: m.type_expense },
];

export function PeriodTransactions({
  title,
  period,
  type,
  onTypeChange,
  categories,
  categoryId,
  onCategoryChange,
  transactions,
  emptyMessage,
  onUpdate,
  onDelete,
}: {
  title: string;
  period: Period;
  type: TypeFilter;
  onTypeChange: (type: TypeFilter) => void;
  categories: Category[];
  categoryId: string | null;
  onCategoryChange: (categoryId: string | null) => void;
  transactions: Transaction[];
  emptyMessage: string;
  onUpdate: (transaction: Transaction) => void;
  onDelete: (transaction: Transaction) => void;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <CardTitle>{title}</CardTitle>
          <CardDescription>{describeCount(transactions.length, type)}</CardDescription>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <CategorySelect
            withAll
            size="sm"
            aria-label={m.category()}
            categories={categories.filter((category) => type === 'all' || category.type === type)}
            value={categoryId}
            onValueChange={onCategoryChange}
          />
          <SegmentedControl
            label={m.transaction_type()}
            options={types.map(({ value, label }) => ({ value, label: label() }))}
            value={type}
            onValueChange={onTypeChange}
          />
        </div>
      </CardHeader>
      <CardContent>
        {transactions.length > 0 ? (
          <TransactionTable
            groups={groupTransactions(transactions, period)}
            categories={categories}
            // a month's heading doesn't say which day a row is from
            showDates={period === 'year' || period === 'all'}
            onUpdate={onUpdate}
            onDelete={onDelete}
          />
        ) : (
          <div className="flex flex-col items-center gap-2 py-8 text-center">
            <ReceiptTextIcon className="size-8 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">{emptyMessage}</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

import { ReceiptTextIcon } from 'lucide-react';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { ActivitySelect } from '@/features/activity/components/activity-select';
import { CategorySelect } from '@/features/category/components/category-select';
import { TransactionTable } from '@/features/transaction/components/transaction-table';
import {
  describeCount,
  groupTransactions,
  summarizeTransactions,
} from '@/features/transaction/transaction.utils';
import { formatCurrency } from '@/lib/utils';
import { m } from '@/paraglide/messages';

import type { Account } from '@/features/account/account.hooks';
import type { Activity } from '@/features/activity/activity.hooks';
import type { Category } from '@/features/category/category.hooks';
import type { EditableTransaction, Transaction } from '@/features/transaction/transaction.hooks';
import type { Period, TypeFilter } from '@/features/transaction/transaction.utils';

const types: { value: TypeFilter; label: () => string }[] = [
  { value: 'all', label: m.type_all },
  { value: 'income', label: m.type_income },
  { value: 'expense', label: m.type_expense },
];

export function PeriodTransactions({
  accountId,
  accounts,
  title,
  period,
  type,
  onTypeChange,
  categories,
  categoryId,
  onCategoryChange,
  activities,
  activityId,
  onActivityChange,
  showTotals,
  transactions,
  emptyMessage,
  onUpdate,
  onDelete,
}: {
  accountId: string;
  accounts: Account[];
  title: string;
  period: Period;
  type: TypeFilter;
  onTypeChange: (type: TypeFilter) => void;
  categories: Category[];
  categoryId: string | null;
  onCategoryChange: (categoryId: string | null) => void;
  activities: Activity[];
  activityId: string | null;
  onActivityChange: (activityId: string | null) => void;
  showTotals: boolean;
  transactions: Transaction[];
  emptyMessage: string;
  onUpdate: (transaction: EditableTransaction) => void;
  onDelete: (transaction: EditableTransaction) => void;
}) {
  const { income, expense, balance } = summarizeTransactions(transactions);
  const totals = [
    income > 0 && `${m.type_income()} ${formatCurrency(income)}`,
    expense > 0 && `${m.type_expense()} ${formatCurrency(expense)}`,
    income > 0 && expense > 0 && `${m.net()} ${formatCurrency(balance)}`,
  ].filter(Boolean);

  return (
    <Card>
      <CardHeader className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <CardTitle>{title}</CardTitle>
          <CardDescription>{describeCount(transactions.length, type)}</CardDescription>
          {showTotals && totals.length > 0 && (
            <p className="text-sm font-medium">{totals.join(' · ')}</p>
          )}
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
          {activities.length > 0 && (
            <ActivitySelect
              withAll
              size="sm"
              aria-label={m.activity()}
              activities={activities}
              value={activityId}
              onValueChange={onActivityChange}
            />
          )}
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
            accountId={accountId}
            accounts={accounts}
            groups={groupTransactions(transactions, period)}
            categories={categories}
            activities={activities}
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

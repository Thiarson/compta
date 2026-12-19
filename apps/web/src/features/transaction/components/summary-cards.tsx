import { ArrowDownCircleIcon, ArrowUpCircleIcon, ScaleIcon, WalletIcon } from 'lucide-react';

import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { cn, formatCurrency } from '@/lib/utils';

export function SummaryCards({
  balance,
  income,
  expense,
  totalBalance,
}: {
  balance: number;
  income: number;
  expense: number;
  totalBalance?: number;
}) {
  return (
    <div
      className={cn(
        'grid gap-4 sm:grid-cols-2',
        totalBalance === undefined ? 'lg:grid-cols-3' : 'xl:grid-cols-4',
      )}
    >
      {totalBalance !== undefined && (
        <Card className="ring-2 ring-primary">
          <CardHeader>
            <CardDescription className="flex items-center gap-1.5 font-medium text-foreground">
              <WalletIcon className="size-4" />
              All accounts
            </CardDescription>
            <CardTitle
              className={cn('text-2xl font-heading', totalBalance < 0 && 'text-destructive')}
            >
              {formatCurrency(totalBalance)}
            </CardTitle>
          </CardHeader>
        </Card>
      )}
      <Card>
        <CardHeader>
          <CardDescription className="flex items-center gap-1.5">
            <ScaleIcon className="size-4" />
            Balance
          </CardDescription>
          <CardTitle className={cn('text-2xl font-heading', balance < 0 && 'text-destructive')}>
            {formatCurrency(balance)}
          </CardTitle>
        </CardHeader>
      </Card>
      <Card>
        <CardHeader>
          <CardDescription className="flex items-center gap-1.5">
            <ArrowUpCircleIcon className="size-4" />
            Income
          </CardDescription>
          <CardTitle className="text-2xl font-heading">{formatCurrency(income)}</CardTitle>
        </CardHeader>
      </Card>
      <Card>
        <CardHeader>
          <CardDescription className="flex items-center gap-1.5">
            <ArrowDownCircleIcon className="size-4" />
            Expense
          </CardDescription>
          <CardTitle className="text-2xl font-heading">{formatCurrency(expense)}</CardTitle>
        </CardHeader>
      </Card>
    </div>
  );
}

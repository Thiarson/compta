import { signedAmount } from '@/features/transaction/transaction.utils';
import { cn, formatCurrency, formatSignedCurrency } from '@/lib/utils';

import type { Transaction } from '@/features/transaction/transaction.hooks';

export function SignedAmount({ transaction }: { transaction: Transaction }) {
  const { type, accountId, amount } = transaction;

  return (
    <span
      className={cn(
        'whitespace-nowrap tabular-nums',
        // a transfer changes nothing overall
        type === 'transfer' ? 'text-muted-foreground' : 'font-semibold',
        type === 'income' && 'text-income',
      )}
    >
      {type === 'transfer'
        ? formatCurrency(amount)
        : formatSignedCurrency(signedAmount(transaction, accountId))}
    </span>
  );
}

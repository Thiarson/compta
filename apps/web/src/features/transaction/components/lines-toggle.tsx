import { ChevronRightIcon } from 'lucide-react';

import { transactionTitle } from '@/features/transaction/transaction.utils';
import { cn } from '@/lib/utils';
import { m } from '@/paraglide/messages';

import type { Transaction } from '@/features/transaction/transaction.hooks';

export function LinesToggle({
  transaction,
  open,
  onOpenChange,
}: {
  transaction: Transaction;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const label = m.lines_count({ count: transaction.lines.length });

  return (
    <button
      type="button"
      aria-expanded={open}
      aria-label={[label, transactionTitle(transaction)].filter(Boolean).join(', ')}
      className="flex min-h-11 cursor-pointer items-center gap-1 rounded-md text-sm font-normal text-muted-foreground hover:text-foreground md:min-h-8"
      onClick={() => onOpenChange(!open)}
    >
      <ChevronRightIcon
        aria-hidden="true"
        className={cn('size-4 shrink-0 transition-transform', open && 'rotate-90')}
      />
      {label}
    </button>
  );
}

import { ChevronRightIcon } from 'lucide-react';

import { isSplit, transactionTitle } from '@/features/transaction/transaction.utils';
import { cn } from '@/lib/utils';
import { m } from '@/paraglide/messages';

import type { Transaction } from '@/features/transaction/transaction.hooks';

export function TransactionTitle({
  transaction,
  open,
  onOpenChange,
}: {
  transaction: Transaction;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const title = transactionTitle(transaction);
  if (!isSplit(transaction)) return title;

  const count = m.lines_count({ count: transaction.lines.length });
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-label={[title, count].filter(Boolean).join(', ')}
      className="relative cursor-pointer rounded-md pr-5 text-left wrap-anywhere after:absolute after:-inset-x-2 after:-inset-y-3 hover:underline"
      onClick={() => onOpenChange(!open)}
    >
      {title}
      {/* out of the text, or it could wrap alone to the next line */}
      <span aria-hidden="true" className="relative">
        <ChevronRightIcon
          className={cn(
            'absolute top-1/2 left-1 size-4 -translate-y-1/2 text-muted-foreground transition-transform',
            open && 'rotate-90',
          )}
        />
      </span>
    </button>
  );
}

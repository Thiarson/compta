import { cn, formatCurrency } from '@/lib/utils';
import { m } from '@/paraglide/messages';

export function DueNote({ due, left }: { due: number; left?: number }) {
  const amount = formatCurrency(due);
  const isShort = left !== undefined && due > left;

  return (
    <p
      className={cn(
        'tabular-nums',
        isShort ? 'text-amber-700 dark:text-amber-400' : 'text-muted-foreground',
      )}
    >
      {isShort ? m.budget_due_short({ amount }) : m.budget_due({ amount })}
    </p>
  );
}

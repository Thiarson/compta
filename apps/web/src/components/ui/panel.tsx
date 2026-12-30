import { cn } from '@/lib/utils';

// Rows stay plain: a card for each would be harder to scan.
export function Panel({ className, ...props }: React.ComponentProps<'section'>) {
  return (
    <section
      className={cn('flex min-w-0 flex-col rounded-xl border bg-background p-4 md:p-6', className)}
      {...props}
    />
  );
}

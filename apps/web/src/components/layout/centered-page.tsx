import { cn } from '@/lib/utils';

export function CenteredPage({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <main className="flex min-h-svh w-full items-center justify-center bg-muted p-4 md:p-10">
      <div className={cn('flex w-full max-w-sm flex-col gap-6', className)} {...props} />
    </main>
  );
}

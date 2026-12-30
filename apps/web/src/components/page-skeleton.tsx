import { Skeleton } from '@/components/ui/skeleton';
import { m } from '@/paraglide/messages';

export function PageSkeleton() {
  return (
    <div role="status" aria-label={m.loading()} className="flex flex-col gap-10">
      <Skeleton className="h-20 max-w-xl" />
      <Skeleton className="h-64" />
    </div>
  );
}

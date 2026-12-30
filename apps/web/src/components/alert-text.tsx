import { TriangleAlertIcon } from 'lucide-react';

import { cn } from '@/lib/utils';

import type { ReactNode } from 'react';

export function AlertText({
  tone = 'danger',
  children,
}: {
  tone?: 'danger' | 'warning';
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        'flex items-start gap-1.5 font-semibold',
        tone === 'danger' ? 'text-destructive' : 'text-warning',
      )}
    >
      <TriangleAlertIcon aria-hidden="true" className="mt-0.5 size-[15px] shrink-0" />
      {children}
    </span>
  );
}

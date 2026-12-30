import { Panel } from '@/components/ui/panel';

import type { ReactNode } from 'react';

export function Section({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Panel aria-label={title} className="h-full gap-2">
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h2 className="text-xl leading-tight">{title}</h2>
        {action}
      </div>
      {children}
    </Panel>
  );
}

import { Panel } from '@/components/ui/panel';

import type { ReactNode } from 'react';

export function Headline({
  title,
  text,
  children,
}: {
  title?: string;
  text?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <Panel className="gap-5 tabular-nums">
      <div className="flex flex-col gap-1.5">
        {title && (
          <p className="font-heading text-4xl leading-[1.1] font-semibold tracking-[-0.01em] text-balance max-md:text-3xl">
            {title}
          </p>
        )}
        {text && <p className="text-lg text-muted-foreground">{text}</p>}
      </div>
      {children}
    </Panel>
  );
}

import type { ReactNode } from 'react';

export function Strong({ children }: { children?: ReactNode }) {
  return <span className="font-medium text-foreground">{children}</span>;
}

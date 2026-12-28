import { Card } from '@/components/ui/card';

import type { ReactNode } from 'react';

export function FigureCard({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Card className="gap-1 px-4">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-heading text-2xl font-semibold">{children}</dd>
    </Card>
  );
}

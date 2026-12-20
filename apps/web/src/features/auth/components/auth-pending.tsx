import { Loader2 } from 'lucide-react';

import { CenteredPage } from '@/components/layout/centered-page';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';

export function AuthPending({ title, ...props }: React.ComponentProps<'div'> & { title: string }) {
  return (
    <CenteredPage role="status" aria-live="polite" {...props}>
      <Card>
        <CardHeader>
          <CardTitle level={1} className="flex items-center gap-2">
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            {title}
          </CardTitle>
        </CardHeader>
      </Card>
    </CenteredPage>
  );
}

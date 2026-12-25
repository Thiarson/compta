import { AlertTriangle } from 'lucide-react';
import { Link } from '@tanstack/react-router';

import { CenteredPage } from '@/components/layout/centered-page';
import { Button } from '@/components/ui/button';
import { buttonVariants } from '@/components/ui/button-variants';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { m } from '@/paraglide/messages';

import type { ErrorComponentProps } from '@tanstack/react-router';

export function ErrorPage({ error, reset }: ErrorComponentProps) {
  return (
    <CenteredPage role="alert">
      <Card>
        <CardHeader>
          <AlertTriangle className="size-8 text-destructive" aria-hidden="true" />
          <CardTitle level={1}>{m.error_page_title()}</CardTitle>
          <CardDescription>
            {import.meta.env.DEV ? error.message : m.error_page_description()}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex gap-2">
          <Button type="button" onClick={reset}>
            {m.try_again()}
          </Button>
          <Link to="/" className={buttonVariants({ variant: 'ghost' })}>
            {m.go_home()}
          </Link>
        </CardContent>
      </Card>
    </CenteredPage>
  );
}

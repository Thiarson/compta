import { FileQuestion } from 'lucide-react';
import { Link } from '@tanstack/react-router';

import { CenteredPage } from '@/components/layout/centered-page';
import { Button } from '@/components/ui/button';
import { buttonVariants } from '@/components/ui/button-variants';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { m } from '@/paraglide/messages';

export function NotFound() {
  return (
    <CenteredPage>
      <Card>
        <CardHeader>
          <FileQuestion className="size-8 text-muted-foreground" aria-hidden="true" />
          <CardTitle level={1}>{m.not_found_title()}</CardTitle>
          <CardDescription>{m.not_found_description()}</CardDescription>
        </CardHeader>
        <CardContent className="flex gap-2">
          <Link to="/" className={buttonVariants()}>
            {m.go_home()}
          </Link>
          <Button type="button" variant="ghost" onClick={() => window.history.back()}>
            {m.go_back()}
          </Button>
        </CardContent>
      </Card>
    </CenteredPage>
  );
}

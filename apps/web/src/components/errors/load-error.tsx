import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardTitle } from '@/components/ui/card';
import { m } from '@/paraglide/messages';

export function LoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <Card className="items-center py-16 text-center">
      <CardContent className="flex flex-col items-center gap-2">
        <CardTitle>{m.load_error_title()}</CardTitle>
        <CardDescription>{m.load_error_description()}</CardDescription>
        <Button variant="outline" onClick={onRetry}>
          {m.try_again()}
        </Button>
      </CardContent>
    </Card>
  );
}

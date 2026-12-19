import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardTitle } from '@/components/ui/card';

export function DashboardError({ onRetry }: { onRetry: () => void }) {
  return (
    <Card className="items-center py-16 text-center">
      <CardContent className="flex flex-col items-center gap-2">
        <CardTitle>Couldn&apos;t load your data</CardTitle>
        <CardDescription>Check your connection and try again.</CardDescription>
        <Button variant="outline" onClick={onRetry}>
          Try again
        </Button>
      </CardContent>
    </Card>
  );
}

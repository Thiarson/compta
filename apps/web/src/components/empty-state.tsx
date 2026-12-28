import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel: string;
  onAction: () => void;
}) {
  return (
    <Card className="items-start gap-3 px-4">
      <h2 className="font-heading text-lg font-semibold">{title}</h2>
      <p className="text-muted-foreground">{description}</p>
      <Button onClick={onAction}>{actionLabel}</Button>
    </Card>
  );
}

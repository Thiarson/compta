import { Panel } from '@/components/ui/panel';
import { Button } from '@/components/ui/button';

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
    <Panel aria-label={title} className="items-start gap-2">
      <h2 className="text-2xl leading-tight">{title}</h2>
      <p className="text-muted-foreground">{description}</p>
      <Button className="mt-2" onClick={onAction}>
        {actionLabel}
      </Button>
    </Panel>
  );
}

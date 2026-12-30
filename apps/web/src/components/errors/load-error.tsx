import { Button } from '@/components/ui/button';
import { Panel } from '@/components/ui/panel';
import { cn } from '@/lib/utils';
import { m } from '@/paraglide/messages';

export function LoadError({
  onRetry,
  isInPanel = false,
}: {
  onRetry: () => void;
  isInPanel?: boolean;
}) {
  return (
    <Panel role="alert" className={cn('items-start gap-2', isInPanel && 'border-0 p-0 md:p-0')}>
      <h2 className="text-xl leading-tight">{m.load_error_title()}</h2>
      <p className="text-muted-foreground">{m.load_error_description()}</p>
      <Button variant="outline" className="mt-2" onClick={onRetry}>
        {m.try_again()}
      </Button>
    </Panel>
  );
}

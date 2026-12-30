import { PlusIcon } from 'lucide-react';

import { Button } from '@/components/ui/button';

export function SettingsIntro({
  text,
  actionLabel,
  onAction,
}: {
  text: string;
  actionLabel: string;
  onAction: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
      <p className="max-w-xl text-muted-foreground">{text}</p>
      <Button variant="outline" onClick={onAction}>
        <PlusIcon />
        {actionLabel}
      </Button>
    </div>
  );
}

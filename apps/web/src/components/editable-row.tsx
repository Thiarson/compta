import { PencilIcon } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';

export function EditableRow({
  name,
  isChild = false,
  editLabel,
  onEdit,
  removal,
  children,
}: {
  name: string;
  isChild?: boolean;
  editLabel: string;
  onEdit: () => void;
  removal?: { label: string; icon: LucideIcon; onClick: () => void };
  children?: ReactNode;
}) {
  return (
    <li className={cn('flex items-center border-b py-[3px] last:border-0', isChild && 'pl-6')}>
      <span className="min-w-0 flex-1 truncate font-medium">{name}</span>
      {children}
      <Button
        variant="ghost"
        size="icon"
        className="text-muted-foreground hover:text-foreground"
        aria-label={editLabel}
        onClick={onEdit}
      >
        <PencilIcon />
      </Button>
      {removal && (
        <Button
          variant="ghost"
          size="icon"
          className="text-muted-foreground hover:text-destructive"
          aria-label={removal.label}
          onClick={removal.onClick}
        >
          <removal.icon />
        </Button>
      )}
    </li>
  );
}

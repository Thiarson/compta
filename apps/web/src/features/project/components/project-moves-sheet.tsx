import { useState } from 'react';
import { Trash2Icon } from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { DeleteMoveDialog } from '@/features/project/components/delete-move-dialog';
import { savedOf } from '@/features/project/project.utils';
import { shortDate } from '@/features/scheduled-payment/scheduled-payment.utils';
import { formatCurrency } from '@/lib/utils';
import { m } from '@/paraglide/messages';

import type { Project, ProjectMove } from '@/features/project/project.hooks';

export function ProjectMovesSheet({
  project,
  open,
  onOpenChange,
}: {
  project: Project;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [deleteTarget, setDeleteTarget] = useState<ProjectMove | null>(null);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="overflow-y-auto">
        <SheetHeader>
          <SheetTitle>{project.name}</SheetTitle>
          <SheetDescription>
            {m.project_move_description({ amount: formatCurrency(savedOf(project)) })}
          </SheetDescription>
        </SheetHeader>
        <div className="px-4">
          {project.moves.length > 0 ? (
            <ul aria-label={m.project_moves()} className="divide-y tabular-nums">
              {project.moves.toReversed().map((move) => {
                const date = shortDate(move.date);
                return (
                  <li key={move.id} className="flex items-center gap-2 py-2">
                    <span className="flex-1">
                      {move.amount > 0 ? m.project_move_added() : m.project_move_taken_back()} ·{' '}
                      {date}
                    </span>
                    <span className="font-medium">{formatCurrency(Math.abs(move.amount))}</span>
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      className="text-muted-foreground hover:text-destructive"
                      aria-label={m.project_move_delete_named({
                        amount: formatCurrency(Math.abs(move.amount)),
                        date,
                      })}
                      onClick={() => setDeleteTarget(move)}
                    >
                      <Trash2Icon />
                    </Button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-muted-foreground">{m.project_moves_empty()}</p>
          )}
        </div>
        <DeleteMoveDialog
          key={deleteTarget?.id}
          projectId={project.id}
          move={deleteTarget}
          onClose={() => setDeleteTarget(null)}
        />
      </SheetContent>
    </Sheet>
  );
}

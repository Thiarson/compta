import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { FieldError } from '@/components/ui/field';
import { useDeleteProjectMove, type ProjectMove } from '@/features/project/project.hooks';
import { errorMessage } from '@/lib/api-error';
import { m } from '@/paraglide/messages';

export function DeleteMoveDialog({
  projectId,
  move,
  onClose,
}: {
  projectId: string;
  move: ProjectMove | null;
  onClose: () => void;
}) {
  const { mutate, error, isPending } = useDeleteProjectMove();

  return (
    <AlertDialog open={move !== null} onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{m.project_move_delete_title()}</AlertDialogTitle>
          <AlertDialogDescription>{m.project_move_delete_description()}</AlertDialogDescription>
        </AlertDialogHeader>
        {error && <FieldError>{errorMessage(error)}</FieldError>}
        <AlertDialogFooter>
          <Button variant="outline" onClick={onClose}>
            {m.cancel()}
          </Button>
          <Button
            variant="destructive"
            onClick={() =>
              move && mutate({ id: projectId, moveId: move.id }, { onSuccess: onClose })
            }
            disabled={isPending}
          >
            {isPending ? m.deleting() : m.delete()}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

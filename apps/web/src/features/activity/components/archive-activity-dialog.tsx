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
import { useArchiveActivity, type Activity } from '@/features/activity/activity.hooks';
import { errorMessage } from '@/lib/api-error';
import { m } from '@/paraglide/messages';

export function ArchiveActivityDialog({
  activity,
  onClose,
}: {
  activity: Activity | null;
  onClose: () => void;
}) {
  const { mutate, error, isPending } = useArchiveActivity();

  return (
    <AlertDialog open={activity !== null} onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {m.activity_archive_title({ name: activity?.name ?? '' })}
          </AlertDialogTitle>
          <AlertDialogDescription>{m.activity_archive_description()}</AlertDialogDescription>
        </AlertDialogHeader>
        {error && <FieldError>{errorMessage(error)}</FieldError>}
        <AlertDialogFooter>
          <Button variant="outline" onClick={onClose}>
            {m.cancel()}
          </Button>
          <Button
            variant="destructive"
            onClick={() => activity && mutate(activity.id, { onSuccess: onClose })}
            disabled={isPending}
          >
            {isPending ? m.activity_archiving() : m.activity_archive()}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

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
import { useArchiveCategory, type Category } from '@/features/category/category.hooks';
import { errorMessage } from '@/lib/api-error';
import { m } from '@/paraglide/messages';

export function ArchiveCategoryDialog({
  category,
  onClose,
}: {
  category: Category | null;
  onClose: () => void;
}) {
  const { mutate, error, isPending } = useArchiveCategory();

  return (
    <AlertDialog open={category !== null} onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {m.category_archive_title({ name: category?.name ?? '' })}
          </AlertDialogTitle>
          <AlertDialogDescription>{m.category_archive_description()}</AlertDialogDescription>
        </AlertDialogHeader>
        {error && <FieldError>{errorMessage(error)}</FieldError>}
        <AlertDialogFooter>
          <Button variant="outline" onClick={onClose}>
            {m.cancel()}
          </Button>
          <Button
            variant="destructive"
            onClick={() => category && mutate(category.id, { onSuccess: onClose })}
            disabled={isPending}
          >
            {isPending ? m.category_archiving() : m.category_archive()}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

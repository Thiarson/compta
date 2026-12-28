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
import { useDeleteDebt, type Debt } from '@/features/debt/debt.hooks';
import { errorMessage } from '@/lib/api-error';
import { m } from '@/paraglide/messages';

export function DeleteDebtDialog({ debt, onClose }: { debt: Debt | null; onClose: () => void }) {
  const { mutate, error, isPending } = useDeleteDebt();

  return (
    <AlertDialog open={debt !== null} onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{m.debt_delete_title({ name: debt?.name ?? '' })}</AlertDialogTitle>
          <AlertDialogDescription>{m.debt_delete_description()}</AlertDialogDescription>
        </AlertDialogHeader>
        {error && <FieldError>{errorMessage(error)}</FieldError>}
        <AlertDialogFooter>
          <Button variant="outline" onClick={onClose}>
            {m.cancel()}
          </Button>
          <Button
            variant="destructive"
            onClick={() => debt && mutate(debt.id, { onSuccess: onClose })}
            disabled={isPending}
          >
            {isPending ? m.deleting() : m.delete()}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

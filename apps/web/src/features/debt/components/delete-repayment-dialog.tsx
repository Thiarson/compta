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
import { useDeleteRepayment, type Repayment } from '@/features/debt/debt.hooks';
import { errorMessage } from '@/lib/api-error';
import { m } from '@/paraglide/messages';

export function DeleteRepaymentDialog({
  debtId,
  repayment,
  onClose,
}: {
  debtId: string;
  repayment: Repayment | null;
  onClose: () => void;
}) {
  const { mutate, error, isPending } = useDeleteRepayment();

  return (
    <AlertDialog open={repayment !== null} onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{m.debt_repayment_delete_title()}</AlertDialogTitle>
          <AlertDialogDescription>{m.debt_repayment_delete_description()}</AlertDialogDescription>
        </AlertDialogHeader>
        {error && <FieldError>{errorMessage(error)}</FieldError>}
        <AlertDialogFooter>
          <Button variant="outline" onClick={onClose}>
            {m.cancel()}
          </Button>
          <Button
            variant="destructive"
            onClick={() =>
              repayment && mutate({ id: debtId, repaymentId: repayment.id }, { onSuccess: onClose })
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

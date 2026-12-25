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
import { useDeleteTransactionConfirmation } from '@/features/transaction/hooks/use-delete-transaction-confirmation';
import { errorMessage } from '@/lib/api-error';
import { m } from '@/paraglide/messages';

import type { Transaction } from '@/features/transaction/transaction.hooks';

export function DeleteTransactionDialog({
  transaction,
  onOpenChange,
  onDeleted,
}: {
  transaction: Transaction | null;
  onOpenChange: (open: boolean) => void;
  onDeleted: () => void;
}) {
  const { handleConfirm, error, isPending } = useDeleteTransactionConfirmation({
    transaction,
    onOpenChange,
    onDeleted,
  });

  return (
    <AlertDialog open={transaction !== null} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{m.transaction_delete_title()}</AlertDialogTitle>
          <AlertDialogDescription>
            {transaction?.description
              ? m.transaction_delete_description_named({ description: transaction.description })
              : m.transaction_delete_description()}
          </AlertDialogDescription>
        </AlertDialogHeader>
        {error && <FieldError>{errorMessage(error)}</FieldError>}
        <AlertDialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {m.cancel()}
          </Button>
          <Button variant="destructive" onClick={handleConfirm} disabled={isPending}>
            {isPending ? m.deleting() : m.delete()}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

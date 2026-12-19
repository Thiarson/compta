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
          <AlertDialogTitle>Delete transaction?</AlertDialogTitle>
          <AlertDialogDescription>
            {transaction?.description ? `“${transaction.description}” ` : ''}
            This will remove this transaction. This action cannot be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        {error && <FieldError>{error.message}</FieldError>}
        <AlertDialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={handleConfirm} disabled={isPending}>
            {isPending ? 'Deleting...' : 'Delete'}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

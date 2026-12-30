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
import { formatDate } from '@/lib/dates';
import { formatCurrency } from '@/lib/utils';
import { m } from '@/paraglide/messages';

import type { Transaction } from '@/features/transaction/transaction.hooks';

export function DeleteTransactionDialog({
  transaction,
  onOpenChange,
}: {
  transaction: Transaction | null;
  onOpenChange: (open: boolean) => void;
}) {
  const { handleConfirm, error, isPending } = useDeleteTransactionConfirmation({
    transaction,
    onOpenChange,
  });
  const details = {
    amount: formatCurrency(Math.abs(transaction?.amount ?? 0)),
    date: transaction ? formatDate(transaction.date) : '',
  };

  return (
    <AlertDialog open={transaction !== null} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{m.transaction_delete_title()}</AlertDialogTitle>
          <AlertDialogDescription>
            {transaction &&
              (transaction.description
                ? m.transaction_delete_description_named({
                    ...details,
                    description: transaction.description,
                  })
                : m.transaction_delete_description(details))}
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

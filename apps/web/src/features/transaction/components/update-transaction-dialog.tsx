import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { FieldError } from '@/components/ui/field';
import { TransactionFormFields } from '@/features/transaction/components/transaction-form-fields';
import { useUpdateTransactionForm } from '@/features/transaction/hooks/use-update-transaction-form';

import type { Transaction } from '@/features/transaction/transaction.hooks';

export function UpdateTransactionDialog({
  transaction,
  onOpenChange,
}: {
  transaction: Transaction | null;
  onOpenChange: (open: boolean) => void;
}) {
  const { fields, isSubmitDisabled, isPending, error, handleSubmit } = useUpdateTransactionForm({
    transaction,
    onOpenChange,
  });

  return (
    <Dialog open={transaction !== null} onOpenChange={onOpenChange}>
      <DialogContent>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>Edit transaction</DialogTitle>
            <DialogDescription>Change the details of this transaction.</DialogDescription>
          </DialogHeader>

          <TransactionFormFields {...fields} />

          {error && <FieldError>{error.message}</FieldError>}

          <DialogFooter showCloseButton>
            <Button type="submit" disabled={isSubmitDisabled}>
              {isPending ? 'Saving...' : 'Save changes'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

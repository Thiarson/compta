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
import { errorMessage } from '@/lib/api-error';
import { m } from '@/paraglide/messages';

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
            <DialogTitle>{m.transaction_edit()}</DialogTitle>
            <DialogDescription>{m.transaction_edit_description()}</DialogDescription>
          </DialogHeader>

          <TransactionFormFields {...fields} />

          {error && <FieldError>{errorMessage(error)}</FieldError>}

          <DialogFooter showCloseButton>
            <Button type="submit" disabled={isSubmitDisabled}>
              {isPending ? m.transaction_saving() : m.transaction_save()}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { TransactionFormFields } from '@/features/transaction/components/transaction-form-fields';
import { useAddTransactionForm } from '@/features/transaction/hooks/use-add-transaction-form';

import type { AddTransactionBody } from '@compta/contracts';

export function AddTransactionDialog({
  open,
  onOpenChange,
  defaultAccountId,
  onSubmit,
  defaultDate,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultAccountId: string;
  onSubmit: (input: AddTransactionBody) => void;
  defaultDate?: string;
}) {
  const { fields, isSubmitDisabled, handleSubmit } = useAddTransactionForm({
    open,
    onOpenChange,
    defaultAccountId,
    onSubmit,
    defaultDate,
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>Add transaction</DialogTitle>
            <DialogDescription>Record a new income or expense.</DialogDescription>
          </DialogHeader>

          <TransactionFormFields {...fields} />

          <DialogFooter showCloseButton>
            <Button type="submit" disabled={isSubmitDisabled}>
              Add transaction
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

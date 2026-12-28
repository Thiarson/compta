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
import { m } from '@/paraglide/messages';

import type { Activity } from '@/features/activity/activity.hooks';
import type { Category } from '@/features/category/category.hooks';
import type { AddTransactionBody } from '@compta/contracts';

export function AddTransactionDialog({
  open,
  onOpenChange,
  defaultAccountId,
  onSubmit,
  defaultDate,
  categories,
  activities,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultAccountId: string;
  onSubmit: (input: AddTransactionBody) => void;
  defaultDate?: string;
  categories: Category[];
  activities: Activity[];
}) {
  const { fields, isSubmitDisabled, handleSubmit } = useAddTransactionForm({
    open,
    onOpenChange,
    defaultAccountId,
    onSubmit,
    defaultDate,
    categories,
    activities,
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>{m.transaction_add()}</DialogTitle>
            <DialogDescription>{m.transaction_add_description()}</DialogDescription>
          </DialogHeader>

          <TransactionFormFields {...fields} />

          <DialogFooter showCloseButton>
            <Button type="submit" disabled={isSubmitDisabled}>
              {m.transaction_add()}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

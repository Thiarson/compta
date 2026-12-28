import { FormDialog } from '@/components/ui/form-dialog';
import { TransactionFormFields } from '@/features/transaction/components/transaction-form-fields';
import { useUpdateTransactionForm } from '@/features/transaction/hooks/use-update-transaction-form';
import { errorMessage } from '@/lib/api-error';
import { m } from '@/paraglide/messages';

import type { Activity } from '@/features/activity/activity.hooks';
import type { Category } from '@/features/category/category.hooks';
import type { EditableTransaction } from '@/features/transaction/transaction.hooks';

export function UpdateTransactionDialog({
  transaction,
  onOpenChange,
  categories,
  activities,
}: {
  transaction: EditableTransaction | null;
  onOpenChange: (open: boolean) => void;
  categories: Category[];
  activities: Activity[];
}) {
  const { fields, isSubmitDisabled, isPending, error, handleSubmit } = useUpdateTransactionForm({
    transaction,
    onOpenChange,
    categories,
    activities,
  });

  return (
    <FormDialog
      open={transaction !== null}
      onOpenChange={onOpenChange}
      title={m.transaction_edit()}
      description={m.transaction_edit_description()}
      submitLabel={isPending ? m.saving() : m.save()}
      isSubmitDisabled={isSubmitDisabled}
      error={error && errorMessage(error)}
      onSubmit={handleSubmit}
    >
      <TransactionFormFields {...fields} />
    </FormDialog>
  );
}

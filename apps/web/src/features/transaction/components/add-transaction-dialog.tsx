import { FormDialog } from '@/components/ui/form-dialog';
import { TransactionFormFields } from '@/features/transaction/components/transaction-form-fields';
import { useAddTransactionForm } from '@/features/transaction/hooks/use-add-transaction-form';
import { m } from '@/paraglide/messages';

import type { Account } from '@/features/account/account.hooks';
import type { Activity } from '@/features/activity/activity.hooks';
import type { Category } from '@/features/category/category.hooks';
import type { TransactionInput } from '@/features/transaction/transaction.hooks';

export function AddTransactionDialog({
  open,
  onOpenChange,
  accounts,
  defaultAccountId,
  onSubmit,
  defaultDate,
  categories,
  activities,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  accounts: Account[];
  defaultAccountId: string;
  onSubmit: (input: TransactionInput) => void;
  defaultDate?: string;
  categories: Category[];
  activities: Activity[];
}) {
  const { fields, isSubmitDisabled, handleSubmit } = useAddTransactionForm({
    open,
    onOpenChange,
    accounts,
    defaultAccountId,
    onSubmit,
    defaultDate,
    categories,
    activities,
  });

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={m.transaction_add()}
      description={m.transaction_add_description()}
      submitLabel={m.transaction_add()}
      isSubmitDisabled={isSubmitDisabled}
      onSubmit={handleSubmit}
    >
      <TransactionFormFields {...fields} />
    </FormDialog>
  );
}

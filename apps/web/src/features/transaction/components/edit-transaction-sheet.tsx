import { FormSheet } from '@/components/ui/form-sheet';
import { TransactionFields } from '@/features/transaction/components/transaction-fields';
import { useUpdateTransactionForm } from '@/features/transaction/hooks/use-update-transaction-form';
import { errorMessage } from '@/lib/api-error';
import { m } from '@/paraglide/messages';

import type { Account } from '@/features/account/account.hooks';
import type { Activity } from '@/features/activity/activity.hooks';
import type { Category } from '@/features/category/category.hooks';
import type { EditableTransaction } from '@/features/transaction/transaction.hooks';

export function EditTransactionSheet({
  transaction,
  onOpenChange,
  accounts,
  categories,
  activities,
}: {
  transaction: EditableTransaction | null;
  onOpenChange: (open: boolean) => void;
  accounts: Account[];
  categories: Category[];
  activities: Activity[];
}) {
  const { fields, isSubmitDisabled, isPending, error, handleSubmit } = useUpdateTransactionForm({
    transaction,
    onOpenChange,
    accounts,
    categories,
    activities,
  });

  return (
    <FormSheet
      open={transaction !== null}
      onOpenChange={onOpenChange}
      values={[
        fields.type,
        fields.amount,
        fields.extras,
        fields.categoryId,
        fields.activityId,
        fields.accountId,
        fields.toAccountId,
        fields.date,
        fields.description,
      ]}
      title={m.transaction_edit()}
      submitLabel={isPending ? m.saving() : m.save()}
      isSubmitDisabled={isSubmitDisabled}
      error={error && errorMessage(error)}
      onSubmit={handleSubmit}
      noValidate
    >
      <TransactionFields
        fields={fields}
        // the account of an income or expense can't be changed
        hasAccount={fields.type === 'transfer'}
        onClose={() => onOpenChange(false)}
      />
    </FormSheet>
  );
}

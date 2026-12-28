import { AmountField } from '@/components/amount-field';
import { FormDialog } from '@/components/ui/form-dialog';
import { DebtDetailsFields } from '@/features/debt/components/debt-details-fields';
import { useEditDebtForm } from '@/features/debt/hooks/use-edit-debt-form';
import { errorMessage } from '@/lib/api-error';
import { m } from '@/paraglide/messages';

import type { Account } from '@/features/account/account.hooks';
import type { Debt } from '@/features/debt/debt.hooks';

export function EditDebtDialog({
  debt,
  accounts,
  open,
  onOpenChange,
}: {
  debt: Debt;
  accounts: Account[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { fields, amount, setAmount, showAmountError, handleSubmit, error, isPending } =
    useEditDebtForm({ debt, onOpenChange });
  const canChangeAmount =
    debt.accountId === null || accounts.some(({ id }) => id === debt.accountId);

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={m.debt_edit()}
      description={canChangeAmount ? m.debt_edit_description() : m.debt_edit_description_closed()}
      submitLabel={isPending ? m.saving() : m.save()}
      isSubmitDisabled={isPending}
      error={error && errorMessage(error)}
      onSubmit={handleSubmit}
    >
      {canChangeAmount && (
        <AmountField
          id="debt-amount"
          value={amount}
          onValueChange={setAmount}
          showError={showAmountError}
        />
      )}
      <DebtDetailsFields {...fields} />
    </FormDialog>
  );
}

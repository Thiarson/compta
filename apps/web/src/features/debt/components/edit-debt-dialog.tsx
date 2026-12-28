import { AmountField } from '@/components/amount-field';
import { Field, FieldLabel } from '@/components/ui/field';
import { FormDialog } from '@/components/ui/form-dialog';
import { Input } from '@/components/ui/input';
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
  const {
    fields,
    amount,
    setAmount,
    date,
    setDate,
    showAmountError,
    handleSubmit,
    error,
    isPending,
  } = useEditDebtForm({ debt, onOpenChange });
  const canChangeEntry =
    debt.accountId === null || accounts.some(({ id }) => id === debt.accountId);

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={m.debt_edit()}
      description={canChangeEntry ? m.debt_edit_description() : m.debt_edit_description_closed()}
      submitLabel={isPending ? m.saving() : m.save()}
      isSubmitDisabled={isPending}
      error={error && errorMessage(error)}
      onSubmit={handleSubmit}
    >
      {canChangeEntry && (
        <>
          <AmountField
            id="debt-amount"
            value={amount}
            onValueChange={setAmount}
            showError={showAmountError}
          />
          <Field>
            <FieldLabel htmlFor="debt-date">{m.date()}</FieldLabel>
            <Input
              id="debt-date"
              type="date"
              required
              value={date}
              onChange={(event) => setDate(event.target.value)}
            />
          </Field>
        </>
      )}
      <DebtDetailsFields {...fields} />
    </FormDialog>
  );
}

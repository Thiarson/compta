import { FormDialog } from '@/components/ui/form-dialog';
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useAccountForm } from '@/features/account/hooks/use-account-form';
import { onAmountChange } from '@/lib/amount-input';
import { errorMessage } from '@/lib/api-error';
import { groupDigits } from '@/lib/utils';
import { m } from '@/paraglide/messages';

import type { Account } from '@/features/account/account.hooks';

export function AccountDialog({
  account,
  open,
  onOpenChange,
}: {
  account?: Account;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const form = useAccountForm({ account, onOpenChange });
  const submitLabel = account ? m.save() : m.account_create();
  const pendingLabel = account ? m.saving() : m.account_creating();

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      values={[form.name, form.openingAmount, form.openingDate]}
      title={account ? m.account_edit() : m.account_add()}
      description={account ? m.account_edit_description() : m.account_add_description()}
      submitLabel={form.isPending ? pendingLabel : submitLabel}
      isSubmitDisabled={form.isPending}
      error={form.error && errorMessage(form.error)}
      onSubmit={form.handleSubmit}
      noValidate
    >
      <Field>
        <FieldLabel htmlFor="account-name">{m.account_name()}</FieldLabel>
        <Input
          id="account-name"
          autoFocus
          placeholder={m.account_name_placeholder()}
          required
          maxLength={50}
          value={form.name}
          onChange={(event) => form.setName(event.target.value)}
          aria-invalid={form.showNameError}
        />
        {form.showNameError && <FieldError>{m.invalid_name_short()}</FieldError>}
      </Field>
      <Field>
        <FieldLabel htmlFor="account-opening-balance">{m.opening_balance_ar()}</FieldLabel>
        <Input
          id="account-opening-balance"
          autoComplete="off"
          placeholder="0"
          value={groupDigits(form.openingAmount)}
          onChange={onAmountChange(form.setOpeningAmount, { allowNegative: true })}
          aria-invalid={form.showAmountError}
          aria-describedby="account-opening-balance-hint"
        />
        <FieldDescription id="account-opening-balance-hint">
          {m.opening_balance_hint()}
        </FieldDescription>
        {form.showAmountError && <FieldError>{m.invalid_opening_balance()}</FieldError>}
      </Field>
      {form.hasOpeningBalance && (
        <Field>
          <FieldLabel htmlFor="account-opening-date">{m.opening_balance_date()}</FieldLabel>
          <Input
            id="account-opening-date"
            type="date"
            value={form.openingDate}
            onChange={(event) => form.setOpeningDate(event.target.value)}
            aria-invalid={form.showDateError}
          />
          {form.showDateError && <FieldError>{m.invalid_date()}</FieldError>}
        </Field>
      )}
    </FormDialog>
  );
}

import { FormDialog } from '@/components/ui/form-dialog';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useAccountForm } from '@/features/account/hooks/use-account-form';
import { errorMessage } from '@/lib/api-error';
import { m } from '@/paraglide/messages';

import type { Account } from '@/features/account/account.hooks';

export function AccountDialog({
  account,
  open,
  onOpenChange,
  onCreated,
}: {
  // the account to edit; none to add one
  account?: Account;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (accountId: string) => void;
}) {
  const { name, setName, showNameError, handleSubmit, error, isPending } = useAccountForm({
    account,
    onOpenChange,
    onCreated,
  });
  const submitLabel = account ? m.save() : m.account_create();
  const pendingLabel = account ? m.saving() : m.account_creating();

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={account ? m.account_edit() : m.account_add()}
      description={account ? m.account_edit_description() : m.account_add_description()}
      submitLabel={isPending ? pendingLabel : submitLabel}
      isSubmitDisabled={isPending}
      error={error && errorMessage(error)}
      onSubmit={handleSubmit}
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
          value={name}
          onChange={(event) => setName(event.target.value)}
          aria-invalid={showNameError}
        />
        {showNameError && <FieldError>{m.invalid_name_short()}</FieldError>}
      </Field>
    </FormDialog>
  );
}

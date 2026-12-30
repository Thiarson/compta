import { AmountField } from '@/components/amount-field';
import { ItemSelect } from '@/components/item-select';
import { Field, FieldLabel } from '@/components/ui/field';
import { FormDialog } from '@/components/ui/form-dialog';
import { Input } from '@/components/ui/input';
import { usePayForm } from '@/features/scheduled-payment/hooks/use-pay-form';
import { errorMessage } from '@/lib/api-error';
import { m } from '@/paraglide/messages';

import type { Account } from '@/features/account/account.hooks';
import type { ScheduledPayment } from '@/features/scheduled-payment/scheduled-payment.hooks';

export function PayDialog({
  payment,
  accounts,
  open,
  onOpenChange,
}: {
  payment: ScheduledPayment;
  accounts: Account[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const form = usePayForm({ payment, accounts, onOpenChange });

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      values={[form.amount, form.accountId, form.date]}
      title={m.payment_pay_title({ name: payment.name })}
      description={m.payment_pay_description()}
      submitLabel={form.isPending ? m.saving() : m.payment_pay_submit()}
      isSubmitDisabled={form.isPending}
      error={form.error && errorMessage(form.error)}
      onSubmit={form.handleSubmit}
    >
      <AmountField
        id="pay-amount"
        label={payment.isApproximate ? m.payment_real_amount() : m.amount_ar()}
        value={form.amount}
        onValueChange={form.setAmount}
        showError={form.showAmountError}
      />
      <Field>
        <FieldLabel htmlFor="pay-account">{m.account()}</FieldLabel>
        <ItemSelect
          id="pay-account"
          className="w-full"
          items={accounts.map(({ id, name }) => ({ value: id, label: name }))}
          value={form.accountId}
          onValueChange={form.setAccountId}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor="pay-date">{m.date()}</FieldLabel>
        <Input
          id="pay-date"
          type="date"
          required
          value={form.date}
          onChange={(event) => form.setDate(event.target.value)}
        />
      </Field>
    </FormDialog>
  );
}

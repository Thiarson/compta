import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { m } from '@/paraglide/messages';

import type { useTransactionFields } from '@/features/transaction/hooks/use-transaction-fields';
import type { TransactionType } from '@/features/transaction/transaction.hooks';

export function TransactionFormFields({
  type,
  setType,
  amount,
  setAmount,
  description,
  setDescription,
  showAmountError,
  showDescriptionError,
}: ReturnType<typeof useTransactionFields>['fields']) {
  return (
    <>
      <Field>
        <FieldLabel htmlFor="transaction-type">{m.type()}</FieldLabel>
        <Select value={type} onValueChange={(value) => setType(value as TransactionType)}>
          <SelectTrigger id="transaction-type" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="income">{m.income()}</SelectItem>
            <SelectItem value="expense">{m.expense()}</SelectItem>
          </SelectContent>
        </Select>
      </Field>

      <Field>
        <FieldLabel htmlFor="transaction-amount">{m.amount_ar()}</FieldLabel>
        <Input
          id="transaction-amount"
          type="number"
          inputMode="decimal"
          min={1}
          max={2_147_483_647}
          step={1}
          placeholder="0"
          value={amount}
          onChange={(event) => setAmount(event.target.value)}
          aria-invalid={showAmountError}
        />
        {showAmountError && <FieldError>{m.amount_error()}</FieldError>}
      </Field>

      <Field>
        <FieldLabel htmlFor="transaction-description">{m.description()}</FieldLabel>
        <Input
          id="transaction-description"
          placeholder={
            type === 'income'
              ? m.description_placeholder_income()
              : m.description_placeholder_expense()
          }
          maxLength={200}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          aria-invalid={showDescriptionError}
        />
        {showDescriptionError && <FieldError>{m.invalid_description_short()}</FieldError>}
      </Field>
    </>
  );
}

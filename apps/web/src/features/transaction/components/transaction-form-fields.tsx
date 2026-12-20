import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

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
        <FieldLabel htmlFor="transaction-type">Type</FieldLabel>
        <Select value={type} onValueChange={(value) => setType(value as TransactionType)}>
          <SelectTrigger id="transaction-type" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="income">Income</SelectItem>
            <SelectItem value="expense">Expense</SelectItem>
          </SelectContent>
        </Select>
      </Field>

      <Field>
        <FieldLabel htmlFor="transaction-amount">Amount (Ar)</FieldLabel>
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
        {showAmountError && <FieldError>Amount must be greater than 0</FieldError>}
      </Field>

      <Field>
        <FieldLabel htmlFor="transaction-description">Description</FieldLabel>
        <Input
          id="transaction-description"
          placeholder={type === 'income' ? 'Salary' : 'Groceries'}
          maxLength={200}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          aria-invalid={showDescriptionError}
        />
        {showDescriptionError && <FieldError>Description must be at least 2 characters</FieldError>}
      </Field>
    </>
  );
}

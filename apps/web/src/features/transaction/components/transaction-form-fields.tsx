import { AmountField } from '@/components/amount-field';
import { DateField } from '@/components/date-field';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { ActivitySelect } from '@/features/activity/components/activity-select';
import { CategorySelect } from '@/features/category/components/category-select';
import { TransferAccountFields } from '@/features/transaction/components/transfer-account-fields';
import { TypeSelect } from '@/features/transaction/components/type-select';
import { m } from '@/paraglide/messages';

import type { useTransactionFields } from '@/features/transaction/hooks/use-transaction-fields';

const descriptionPlaceholders = {
  income: m.description_placeholder_income,
  expense: m.description_placeholder_expense,
  transfer: m.description_placeholder_transfer,
};

export function TransactionFormFields({
  types,
  type,
  setType,
  accounts,
  accountId,
  setAccountId,
  toAccountId,
  setToAccountId,
  categories,
  categoryId,
  setCategoryId,
  activities,
  activityId,
  setActivityId,
  amount,
  setAmount,
  date,
  setDate,
  description,
  setDescription,
  showAmountError,
  showDescriptionError,
}: ReturnType<typeof useTransactionFields>['fields']) {
  return (
    <>
      {types.length > 1 && (
        <Field>
          <FieldLabel htmlFor="transaction-type">{m.type()}</FieldLabel>
          <TypeSelect id="transaction-type" types={types} value={type} onValueChange={setType} />
        </Field>
      )}

      {type === 'transfer' ? (
        <TransferAccountFields
          accounts={accounts}
          accountId={accountId}
          setAccountId={setAccountId}
          toAccountId={toAccountId}
          setToAccountId={setToAccountId}
        />
      ) : (
        <>
          <Field>
            <FieldLabel htmlFor="transaction-category">{m.category()}</FieldLabel>
            <CategorySelect
              id="transaction-category"
              className="w-full"
              categories={categories}
              value={categoryId}
              onValueChange={setCategoryId}
            />
          </Field>

          {activities.length > 0 && (
            <Field>
              <FieldLabel htmlFor="transaction-activity">{m.activity()}</FieldLabel>
              <ActivitySelect
                id="transaction-activity"
                className="w-full"
                activities={activities}
                value={activityId}
                onValueChange={setActivityId}
              />
            </Field>
          )}
        </>
      )}

      <AmountField
        id="transaction-amount"
        value={amount}
        onValueChange={setAmount}
        showError={showAmountError}
      />

      <DateField id="transaction-date" value={date} onValueChange={setDate} />

      <Field>
        <FieldLabel htmlFor="transaction-description">{m.description()}</FieldLabel>
        <Input
          id="transaction-description"
          placeholder={descriptionPlaceholders[type]()}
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

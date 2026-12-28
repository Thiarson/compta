import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { ActivitySelect } from '@/features/activity/components/activity-select';
import { CategorySelect } from '@/features/category/components/category-select';
import { TypeSelect } from '@/features/transaction/components/type-select';
import { m } from '@/paraglide/messages';

import type { useTransactionFields } from '@/features/transaction/hooks/use-transaction-fields';

export function TransactionFormFields({
  type,
  setType,
  categories,
  categoryId,
  setCategoryId,
  activities,
  activityId,
  setActivityId,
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
        <TypeSelect id="transaction-type" value={type} onValueChange={setType} />
      </Field>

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

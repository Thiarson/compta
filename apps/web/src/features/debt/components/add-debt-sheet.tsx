import { debtKinds, type DebtKind } from '@compta/contracts';

import { AmountField } from '@/components/amount-field';
import { ItemSelect } from '@/components/item-select';
import { Field, FieldLabel } from '@/components/ui/field';
import { FormSheet } from '@/components/ui/form-sheet';
import { Input } from '@/components/ui/input';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { ActivitySelect } from '@/features/activity/components/activity-select';
import { CategorySelect } from '@/features/category/components/category-select';
import { DebtDetailsFields } from '@/features/debt/components/debt-details-fields';
import { kindLabels } from '@/features/debt/debt.utils';
import { useAddDebtForm } from '@/features/debt/hooks/use-add-debt-form';
import { errorMessage } from '@/lib/api-error';
import { m } from '@/paraglide/messages';

import type { Account } from '@/features/account/account.hooks';
import type { Activity } from '@/features/activity/activity.hooks';
import type { Category } from '@/features/category/category.hooks';

const hints: Record<DebtKind, () => string> = {
  lent: m.debt_hint_lent,
  borrowed: m.debt_hint_borrowed,
  paid_for_me: m.debt_hint_paid_for_me,
};

export function AddDebtSheet({
  accounts,
  categories,
  activities,
  open,
  onOpenChange,
}: {
  accounts: Account[];
  categories: Category[];
  activities: Activity[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const form = useAddDebtForm({ accounts, onOpenChange });
  const isExisting = form.kind !== 'paid_for_me' && !form.movesMoney;
  const availableCategories = categories.filter(
    ({ type, isArchived }) => type === 'expense' && !isArchived,
  );
  const availableActivities = activities.filter(({ isArchived }) => !isArchived);

  return (
    <FormSheet
      open={open}
      onOpenChange={onOpenChange}
      values={[
        form.kind,
        form.amount,
        form.movesMoney,
        form.accountId,
        form.categoryId,
        form.activityId,
        form.date,
        form.details.name,
        form.details.dueDate,
        form.details.note,
      ]}
      title={m.debt_add()}
      description={isExisting ? m.debt_hint_existing() : hints[form.kind]()}
      submitLabel={form.isPending ? m.saving() : m.debt_add()}
      isSubmitDisabled={form.isPending}
      error={form.error && errorMessage(form.error)}
      onSubmit={form.handleSubmit}
    >
      <SegmentedControl
        label={m.debt_kind()}
        options={debtKinds.map((value) => ({ value, label: kindLabels[value]() }))}
        value={form.kind}
        onValueChange={form.setKind}
      />
      <AmountField
        id="debt-amount"
        value={form.amount}
        onValueChange={form.setAmount}
        showError={form.showAmountError}
      />
      {form.kind === 'paid_for_me' ? (
        <Field>
          <FieldLabel htmlFor="debt-category">{m.category()}</FieldLabel>
          <CategorySelect
            id="debt-category"
            className="w-full"
            categories={availableCategories}
            value={form.categoryId}
            onValueChange={form.setCategoryId}
          />
        </Field>
      ) : (
        <>
          <label className="flex items-center gap-2 text-base">
            <input
              type="checkbox"
              className="size-4 accent-primary"
              checked={form.movesMoney}
              onChange={(event) => form.setMovesMoney(event.target.checked)}
            />
            {form.kind === 'lent' ? m.debt_from_account() : m.debt_to_account()}
          </label>
          {form.movesMoney ? (
            <Field>
              <FieldLabel htmlFor="debt-account">{m.account()}</FieldLabel>
              <ItemSelect
                id="debt-account"
                className="w-full"
                items={accounts.map(({ id, name }) => ({ value: id, label: name }))}
                value={form.accountId}
                onValueChange={form.setAccountId}
              />
            </Field>
          ) : (
            <p className="text-sm text-muted-foreground">{m.debt_existing_amount()}</p>
          )}
        </>
      )}
      {availableActivities.length > 0 && (
        <Field>
          <FieldLabel htmlFor="debt-activity">{m.activity()}</FieldLabel>
          <ActivitySelect
            id="debt-activity"
            className="w-full"
            activities={availableActivities}
            value={form.activityId}
            onValueChange={form.setActivityId}
          />
        </Field>
      )}
      <Field>
        <FieldLabel htmlFor="debt-date">{m.date()}</FieldLabel>
        <Input
          id="debt-date"
          type="date"
          required
          value={form.date}
          onChange={(event) => form.setDate(event.target.value)}
        />
      </Field>
      <DebtDetailsFields {...form.details} />
    </FormSheet>
  );
}

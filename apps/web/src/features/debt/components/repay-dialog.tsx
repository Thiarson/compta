import { MAX_AMOUNT } from '@compta/contracts';

import { AmountField } from '@/components/amount-field';
import { ItemSelect } from '@/components/item-select';
import { Field, FieldLabel } from '@/components/ui/field';
import { FormDialog } from '@/components/ui/form-dialog';
import { Input } from '@/components/ui/input';
import { ActivitySelect } from '@/features/activity/components/activity-select';
import { CategorySelect } from '@/features/category/components/category-select';
import { isOwedToMe, remainingOf } from '@/features/debt/debt.utils';
import { useRepayForm } from '@/features/debt/hooks/use-repay-form';
import { errorMessage } from '@/lib/api-error';
import { formatCurrency } from '@/lib/utils';
import { m } from '@/paraglide/messages';

import type { Account } from '@/features/account/account.hooks';
import type { Activity } from '@/features/activity/activity.hooks';
import type { Category } from '@/features/category/category.hooks';
import type { Debt } from '@/features/debt/debt.hooks';

export function RepayDialog({
  debt,
  accounts,
  categories,
  activities,
  open,
  onOpenChange,
}: {
  debt: Debt;
  accounts: Account[];
  categories: Category[];
  activities: Activity[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const form = useRepayForm({ debt, accounts, onOpenChange });
  const interestType = isOwedToMe(debt) ? 'income' : 'expense';
  const availableActivities = activities.filter(
    ({ id, isArchived }) => !isArchived || id === debt.activityId,
  );

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={m.debt_repay_title({ name: debt.name })}
      description={m.debt_repay_description({ amount: formatCurrency(remainingOf(debt)) })}
      submitLabel={form.isPending ? m.saving() : m.debt_repay_submit()}
      isSubmitDisabled={form.isPending}
      error={form.error && errorMessage(form.error)}
      onSubmit={form.handleSubmit}
    >
      <AmountField
        id="repay-amount"
        label={m.debt_amount_paid()}
        value={form.amount}
        onValueChange={form.setAmount}
        showError={form.showAmountError}
      />
      <Field>
        <FieldLabel htmlFor="repay-interest">{m.debt_interest_optional()}</FieldLabel>
        <Input
          id="repay-interest"
          type="number"
          inputMode="decimal"
          min={0}
          max={MAX_AMOUNT}
          step={1}
          placeholder="0"
          value={form.interest}
          onChange={(event) => form.setInterest(event.target.value)}
        />
      </Field>
      {form.hasInterest && (
        <Field>
          <FieldLabel htmlFor="repay-category">{m.debt_interest_category()}</FieldLabel>
          <CategorySelect
            id="repay-category"
            className="w-full"
            categories={categories.filter(
              ({ type, isArchived }) => type === interestType && !isArchived,
            )}
            value={form.categoryId}
            onValueChange={form.setCategoryId}
          />
        </Field>
      )}
      <Field>
        <FieldLabel htmlFor="repay-account">{m.account()}</FieldLabel>
        <ItemSelect
          id="repay-account"
          className="w-full"
          items={accounts.map(({ id, name }) => ({ value: id, label: name }))}
          value={form.accountId}
          onValueChange={form.setAccountId}
        />
      </Field>
      {availableActivities.length > 0 && (
        <Field>
          <FieldLabel htmlFor="repay-activity">{m.activity()}</FieldLabel>
          <ActivitySelect
            id="repay-activity"
            className="w-full"
            activities={availableActivities}
            value={form.activityId}
            onValueChange={form.setActivityId}
          />
        </Field>
      )}
      <Field>
        <FieldLabel htmlFor="repay-date">{m.date()}</FieldLabel>
        <Input
          id="repay-date"
          type="date"
          required
          value={form.date}
          onChange={(event) => form.setDate(event.target.value)}
        />
      </Field>
    </FormDialog>
  );
}

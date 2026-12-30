import { AmountField } from '@/components/amount-field';
import { ItemSelect } from '@/components/item-select';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { FormSheet } from '@/components/ui/form-sheet';
import { Input } from '@/components/ui/input';
import { ActivitySelect } from '@/features/activity/components/activity-select';
import { CategorySelect } from '@/features/category/components/category-select';
import { useScheduledPaymentForm } from '@/features/scheduled-payment/hooks/use-scheduled-payment-form';
import { repeatLabels } from '@/features/scheduled-payment/scheduled-payment.utils';
import { errorMessage } from '@/lib/api-error';
import { m } from '@/paraglide/messages';

import { repeats, type Repeat } from '@compta/contracts';
import type { Activity } from '@/features/activity/activity.hooks';
import type { Category } from '@/features/category/category.hooks';
import type { ScheduledPayment } from '@/features/scheduled-payment/scheduled-payment.hooks';

export function ScheduledPaymentSheet({
  payment,
  defaultDate,
  categories,
  activities,
  open,
  onOpenChange,
}: {
  payment?: ScheduledPayment;
  defaultDate: string;
  categories: Category[];
  activities: Activity[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const form = useScheduledPaymentForm({ payment, defaultDate, onOpenChange });
  const submitLabel = payment ? m.save() : m.payment_add();

  // An archived category or activity is only offered to the payment that already has it.
  const availableCategories = categories.filter(
    ({ id, type, isArchived }) => type === 'expense' && (!isArchived || id === payment?.categoryId),
  );
  const availableActivities = activities.filter(
    ({ id, isArchived }) => !isArchived || id === payment?.activityId,
  );

  return (
    <FormSheet
      open={open}
      onOpenChange={onOpenChange}
      values={[
        form.name,
        form.amount,
        form.isApproximate,
        form.repeat,
        form.dueDate,
        form.categoryId,
        form.activityId,
      ]}
      title={payment ? m.payment_edit() : m.payment_add()}
      description={payment ? m.payment_edit_description() : m.payment_add_description()}
      submitLabel={form.isPending ? m.saving() : submitLabel}
      isSubmitDisabled={form.isPending}
      error={form.error && errorMessage(form.error)}
      onSubmit={form.handleSubmit}
    >
      <Field>
        <FieldLabel htmlFor="payment-name">{m.payment_name()}</FieldLabel>
        <Input
          id="payment-name"
          autoFocus
          placeholder={m.payment_name_placeholder()}
          maxLength={50}
          value={form.name}
          onChange={(event) => form.setName(event.target.value)}
          aria-invalid={form.showNameError}
        />
        {form.showNameError && <FieldError>{m.invalid_name_short()}</FieldError>}
      </Field>

      <AmountField
        id="payment-amount"
        value={form.amount}
        onValueChange={form.setAmount}
        showError={form.showAmountError}
      />
      <label className="flex items-center gap-2 text-base">
        <input
          type="checkbox"
          className="size-4 accent-primary"
          checked={form.isApproximate}
          onChange={(event) => form.setIsApproximate(event.target.checked)}
        />
        {m.payment_approximate()}
      </label>

      <Field>
        <FieldLabel htmlFor="payment-repeat">{m.repeat()}</FieldLabel>
        <ItemSelect
          id="payment-repeat"
          className="w-full"
          items={repeats.map((value) => ({ value, label: repeatLabels[value]() }))}
          value={form.repeat}
          onValueChange={(value) => form.setRepeat(value as Repeat)}
        />
      </Field>

      <Field>
        <FieldLabel htmlFor="payment-due-date">
          {form.repeat === 'once' ? m.payment_due_date() : m.payment_next_due_date()}
        </FieldLabel>
        <Input
          id="payment-due-date"
          type="date"
          min="2000-01-01"
          max="2999-12-31"
          value={form.dueDate}
          onChange={(event) => form.setDueDate(event.target.value)}
          aria-invalid={form.showDueDateError}
        />
        {form.showDueDateError && <FieldError>{m.invalid_due_date()}</FieldError>}
      </Field>

      <Field>
        <FieldLabel htmlFor="payment-category">{m.category()}</FieldLabel>
        <CategorySelect
          id="payment-category"
          className="w-full"
          categories={availableCategories}
          value={form.categoryId}
          onValueChange={form.setCategoryId}
        />
      </Field>

      {availableActivities.length > 0 && (
        <Field>
          <FieldLabel htmlFor="payment-activity">{m.activity()}</FieldLabel>
          <ActivitySelect
            id="payment-activity"
            className="w-full"
            activities={availableActivities}
            value={form.activityId}
            onValueChange={form.setActivityId}
          />
        </Field>
      )}
    </FormSheet>
  );
}

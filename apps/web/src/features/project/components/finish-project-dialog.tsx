import { AmountField } from '@/components/amount-field';
import { DateField } from '@/components/date-field';
import { ItemSelect } from '@/components/item-select';
import { Field, FieldLabel } from '@/components/ui/field';
import { FormDialog } from '@/components/ui/form-dialog';
import { CategorySelect } from '@/features/category/components/category-select';
import { useFinishForm } from '@/features/project/hooks/use-finish-form';
import { errorMessage } from '@/lib/api-error';
import { m } from '@/paraglide/messages';

import type { Account } from '@/features/account/account.hooks';
import type { Category } from '@/features/category/category.hooks';
import type { Project } from '@/features/project/project.hooks';

export function FinishProjectDialog({
  project,
  accounts,
  categories,
  open,
  onOpenChange,
}: {
  project: Project;
  accounts: Account[];
  categories: Category[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const form = useFinishForm({ project, accounts, onOpenChange });
  const availableCategories = categories.filter(
    ({ type, isArchived }) => type === 'expense' && !isArchived,
  );

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      values={[form.recordsPurchase, form.amount, form.accountId, form.categoryId, form.date]}
      title={m.project_finish_title({ name: project.name })}
      description={m.project_finish_description()}
      submitLabel={form.isPending ? m.saving() : m.project_finish()}
      isSubmitDisabled={form.isPending}
      error={form.error && errorMessage(form.error)}
      onSubmit={form.handleSubmit}
    >
      <label className="flex items-center gap-2 text-base">
        <input
          type="checkbox"
          className="size-4 accent-primary"
          checked={form.recordsPurchase}
          onChange={(event) => form.setRecordsPurchase(event.target.checked)}
        />
        {m.project_finish_purchase()}
      </label>
      {form.recordsPurchase && (
        <>
          <AmountField
            id="finish-amount"
            value={form.amount}
            onValueChange={form.setAmount}
            showError={form.showAmountError}
          />
          <Field>
            <FieldLabel htmlFor="finish-account">{m.account()}</FieldLabel>
            <ItemSelect
              id="finish-account"
              className="w-full"
              items={accounts.map(({ id, name }) => ({ value: id, label: name }))}
              value={form.accountId}
              onValueChange={form.setAccountId}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="finish-category">{m.category()}</FieldLabel>
            <CategorySelect
              id="finish-category"
              className="w-full"
              categories={availableCategories}
              value={form.categoryId}
              onValueChange={form.setCategoryId}
            />
          </Field>
        </>
      )}
      <DateField id="finish-date" value={form.date} onValueChange={form.setDate} />
    </FormDialog>
  );
}

import { FormDialog } from '@/components/ui/form-dialog';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { useCategoryForm } from '@/features/category/hooks/use-category-form';
import { errorMessage } from '@/lib/api-error';
import { m } from '@/paraglide/messages';

import type { Category } from '@/features/category/category.hooks';

export function CategoryDialog({
  category,
  open,
  onOpenChange,
}: {
  category?: Category;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { name, setName, type, setType, showNameError, handleSubmit, error, isPending } =
    useCategoryForm({ category, onOpenChange });
  const submitLabel = category ? m.save() : m.category_add();

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      values={[name, type]}
      title={category ? m.category_edit() : m.category_add()}
      description={category ? m.category_edit_description() : m.category_add_description()}
      submitLabel={isPending ? m.saving() : submitLabel}
      isSubmitDisabled={isPending}
      error={error && errorMessage(error)}
      onSubmit={handleSubmit}
      noValidate
    >
      <Field>
        <FieldLabel htmlFor="category-name">{m.category_name()}</FieldLabel>
        <Input
          id="category-name"
          autoFocus
          required
          maxLength={50}
          value={name}
          onChange={(event) => setName(event.target.value)}
          aria-invalid={showNameError}
        />
        {showNameError && <FieldError>{m.invalid_name_short()}</FieldError>}
      </Field>

      {!category && (
        <SegmentedControl
          isFullWidth
          label={m.type()}
          options={[
            { value: 'expense', label: m.expense() },
            { value: 'income', label: m.income() },
          ]}
          value={type}
          onValueChange={setType}
        />
      )}
    </FormDialog>
  );
}

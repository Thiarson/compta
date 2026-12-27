import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useCategoryForm } from '@/features/category/hooks/use-category-form';
import { TypeSelect } from '@/features/transaction/components/type-select';
import { errorMessage } from '@/lib/api-error';
import { m } from '@/paraglide/messages';

import type { Category } from '@/features/category/category.hooks';

export function CategoryDialog({
  category,
  open,
  onOpenChange,
}: {
  // the category to edit; none to add one
  category?: Category;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { name, setName, type, setType, showNameError, handleSubmit, error, isPending } =
    useCategoryForm({ category, onOpenChange });
  const submitLabel = category ? m.save() : m.category_add();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>{category ? m.category_edit() : m.category_add()}</DialogTitle>
            <DialogDescription>
              {category ? m.category_edit_description() : m.category_add_description()}
            </DialogDescription>
          </DialogHeader>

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
            <Field>
              <FieldLabel htmlFor="category-type">{m.type()}</FieldLabel>
              <TypeSelect id="category-type" value={type} onValueChange={setType} />
            </Field>
          )}

          {error && <FieldError>{errorMessage(error)}</FieldError>}

          <DialogFooter showCloseButton>
            <Button type="submit" disabled={isPending}>
              {isPending ? m.saving() : submitLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

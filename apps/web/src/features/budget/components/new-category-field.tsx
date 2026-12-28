import { useState, type KeyboardEvent } from 'react';

import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useCreateCategory } from '@/features/category/category.hooks';
import { errorMessage } from '@/lib/api-error';
import { m } from '@/paraglide/messages';

export function NewCategoryField() {
  const { mutate, error, isPending } = useCreateCategory();
  const [name, setName] = useState('');
  const trimmed = name.trim();
  const canAdd = trimmed.length >= 2 && !isPending;

  function add() {
    if (canAdd) mutate({ name: trimmed, type: 'expense' }, { onSuccess: () => setName('') });
  }

  function handleKeyDown(event: KeyboardEvent) {
    if (event.key !== 'Enter') return;
    // would submit the budget around this field
    event.preventDefault();
    add();
  }

  return (
    <Field>
      <FieldLabel htmlFor="budget-new-category">{m.budget_new_category()}</FieldLabel>
      <div className="flex gap-2">
        <Input
          id="budget-new-category"
          value={name}
          onChange={(event) => setName(event.target.value)}
          onKeyDown={handleKeyDown}
        />
        <Button type="button" variant="outline" disabled={!canAdd} onClick={add}>
          {m.category_add()}
        </Button>
      </div>
      {error && <FieldError>{errorMessage(error)}</FieldError>}
    </Field>
  );
}

import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { m } from '@/paraglide/messages';

import type { useDebtDetails } from '@/features/debt/hooks/use-debt-details';

export function DebtDetailsFields({
  name,
  setName,
  dueDate,
  setDueDate,
  note,
  setNote,
  showNameError,
}: ReturnType<typeof useDebtDetails>['fields']) {
  return (
    <>
      <Field>
        <FieldLabel htmlFor="debt-name">{m.debt_name()}</FieldLabel>
        <Input
          id="debt-name"
          placeholder={m.debt_name_placeholder()}
          maxLength={50}
          value={name}
          onChange={(event) => setName(event.target.value)}
          aria-invalid={showNameError}
        />
        {showNameError && <FieldError>{m.invalid_name_short()}</FieldError>}
      </Field>
      <Field>
        <FieldLabel htmlFor="debt-due-date">{m.debt_due_date_optional()}</FieldLabel>
        <Input
          id="debt-due-date"
          type="date"
          min="2000-01-01"
          max="2999-12-31"
          value={dueDate}
          onChange={(event) => setDueDate(event.target.value)}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor="debt-note">{m.debt_note_optional()}</FieldLabel>
        <Input
          id="debt-note"
          maxLength={200}
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
      </Field>
    </>
  );
}

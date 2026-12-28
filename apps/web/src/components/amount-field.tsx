import { MAX_AMOUNT } from '@compta/contracts';

import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { m } from '@/paraglide/messages';

export function AmountField({
  id,
  label = m.amount_ar(),
  value,
  onValueChange,
  showError,
}: {
  id: string;
  label?: string;
  value: string;
  onValueChange: (value: string) => void;
  showError: boolean;
}) {
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input
        id={id}
        type="number"
        inputMode="decimal"
        min={1}
        max={MAX_AMOUNT}
        step={1}
        placeholder="0"
        value={value}
        onChange={(event) => onValueChange(event.target.value)}
        aria-invalid={showError}
      />
      {showError && <FieldError>{m.amount_error()}</FieldError>}
    </Field>
  );
}

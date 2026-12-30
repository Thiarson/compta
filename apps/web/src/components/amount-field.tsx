import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { onAmountChange } from '@/lib/amount-input';
import { groupDigits } from '@/lib/utils';
import { m } from '@/paraglide/messages';

export function AmountField({
  id,
  label = m.amount_ar(),
  value,
  onValueChange,
  showError,
  hint,
}: {
  id: string;
  label?: string;
  value: string;
  onValueChange: (value: string) => void;
  showError?: boolean;
  hint?: string;
}) {
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input
        id={id}
        inputMode="numeric"
        autoComplete="off"
        placeholder="0"
        value={groupDigits(value)}
        onChange={onAmountChange(onValueChange)}
        aria-invalid={showError}
        aria-describedby={hint && `${id}-hint`}
      />
      {hint && <FieldDescription id={`${id}-hint`}>{hint}</FieldDescription>}
      {showError && <FieldError>{m.amount_error()}</FieldError>}
    </Field>
  );
}

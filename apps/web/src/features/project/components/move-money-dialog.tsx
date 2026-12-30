import { AmountField } from '@/components/amount-field';
import { Field, FieldLabel } from '@/components/ui/field';
import { FormDialog } from '@/components/ui/form-dialog';
import { Input } from '@/components/ui/input';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { useMoveMoneyForm } from '@/features/project/hooks/use-move-money-form';
import { savedOf } from '@/features/project/project.utils';
import { errorMessage } from '@/lib/api-error';
import { formatCurrency, toIsoDate } from '@/lib/utils';
import { m } from '@/paraglide/messages';

import type { Project } from '@/features/project/project.hooks';

export function MoveMoneyDialog({
  project,
  free,
  open,
  onOpenChange,
}: {
  project: Project;
  free: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const form = useMoveMoneyForm({ project, onOpenChange });
  const submitLabel =
    form.type === 'add' ? m.project_move_add_submit() : m.project_move_withdraw_submit();

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      values={[form.type, form.amount, form.date]}
      title={project.name}
      description={m.project_move_description({ amount: formatCurrency(savedOf(project)) })}
      submitLabel={form.isPending ? m.saving() : submitLabel}
      isSubmitDisabled={form.isPending}
      error={form.error && errorMessage(form.error)}
      onSubmit={form.handleSubmit}
    >
      <SegmentedControl
        label={m.project_move()}
        options={[
          { value: 'add', label: m.project_move_add() },
          { value: 'withdraw', label: m.project_move_withdraw() },
        ]}
        value={form.type}
        onValueChange={form.setType}
      />
      <AmountField
        id="move-amount"
        value={form.amount}
        onValueChange={form.setAmount}
        showError={form.showAmountError}
        hint={
          form.type === 'add' ? m.project_free_hint({ amount: formatCurrency(free) }) : undefined
        }
      />
      <Field>
        <FieldLabel htmlFor="move-date">{m.date()}</FieldLabel>
        <Input
          id="move-date"
          type="date"
          required
          max={toIsoDate(new Date())}
          value={form.date}
          onChange={(event) => form.setDate(event.target.value)}
        />
      </Field>
    </FormDialog>
  );
}

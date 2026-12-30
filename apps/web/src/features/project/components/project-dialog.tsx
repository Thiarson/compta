import { projectKinds, type ProjectKind } from '@compta/contracts';

import { AmountField } from '@/components/amount-field';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { FormDialog } from '@/components/ui/form-dialog';
import { Input } from '@/components/ui/input';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { useProjectForm } from '@/features/project/hooks/use-project-form';
import { errorMessage } from '@/lib/api-error';
import { m } from '@/paraglide/messages';

import type { Project } from '@/features/project/project.hooks';

const kindLabels: Record<ProjectKind, () => string> = {
  target: m.project_kind_target,
  monthly: m.project_kind_monthly,
};

export function ProjectDialog({
  project,
  open,
  onOpenChange,
}: {
  project?: Project;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const form = useProjectForm({ project, onOpenChange });
  const submitLabel = project ? m.save() : m.project_add();

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      values={[form.kind, form.name, form.amount, form.targetDate]}
      title={project ? m.project_edit() : m.project_add()}
      description={project ? m.project_edit_description() : m.project_add_description()}
      submitLabel={form.isPending ? m.saving() : submitLabel}
      isSubmitDisabled={form.isPending}
      error={form.error && errorMessage(form.error)}
      onSubmit={form.handleSubmit}
    >
      <SegmentedControl
        label={m.project_kind()}
        options={projectKinds.map((value) => ({ value, label: kindLabels[value]() }))}
        value={form.kind}
        onValueChange={form.setKind}
      />
      <Field>
        <FieldLabel htmlFor="project-name">{m.project_name()}</FieldLabel>
        <Input
          id="project-name"
          placeholder={m.project_name_placeholder()}
          maxLength={50}
          value={form.name}
          onChange={(event) => form.setName(event.target.value)}
          aria-invalid={form.showNameError}
        />
        {form.showNameError && <FieldError>{m.invalid_name_short()}</FieldError>}
      </Field>
      <AmountField
        id="project-amount"
        label={form.kind === 'target' ? m.project_target_amount() : m.project_monthly_amount()}
        value={form.amount}
        onValueChange={form.setAmount}
        showError={form.showAmountError}
      />
      {form.kind === 'target' && (
        <Field>
          <FieldLabel htmlFor="project-target-date">{m.project_target_date_optional()}</FieldLabel>
          <Input
            id="project-target-date"
            type="date"
            min="2000-01-01"
            max="2999-12-31"
            value={form.targetDate}
            onChange={(event) => form.setTargetDate(event.target.value)}
          />
        </Field>
      )}
    </FormDialog>
  );
}

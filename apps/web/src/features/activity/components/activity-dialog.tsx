import { FormDialog } from '@/components/ui/form-dialog';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { ActivitySelect } from '@/features/activity/components/activity-select';
import { useActivityForm } from '@/features/activity/hooks/use-activity-form';
import { errorMessage } from '@/lib/api-error';
import { m } from '@/paraglide/messages';

import type { Activity } from '@/features/activity/activity.hooks';

export function ActivityDialog({
  activity,
  parents,
  open,
  onOpenChange,
}: {
  // the activity to edit; none to add one
  activity?: Activity;
  parents: Activity[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { name, setName, parentId, setParentId, showNameError, handleSubmit, error, isPending } =
    useActivityForm({ activity, onOpenChange });
  const submitLabel = activity ? m.save() : m.activity_add();

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={activity ? m.activity_edit() : m.activity_add()}
      description={activity ? m.activity_edit_description() : m.activity_add_description()}
      submitLabel={isPending ? m.saving() : submitLabel}
      isSubmitDisabled={isPending}
      error={error && errorMessage(error)}
      onSubmit={handleSubmit}
      noValidate
    >
      <Field>
        <FieldLabel htmlFor="activity-name">{m.activity_name()}</FieldLabel>
        <Input
          id="activity-name"
          autoFocus
          required
          maxLength={50}
          value={name}
          onChange={(event) => setName(event.target.value)}
          aria-invalid={showNameError}
        />
        {showNameError && <FieldError>{m.invalid_name_short()}</FieldError>}
      </Field>

      {!activity && parents.length > 0 && (
        <Field>
          <FieldLabel htmlFor="activity-parent">{m.activity_parent()}</FieldLabel>
          <ActivitySelect
            id="activity-parent"
            className="w-full"
            activities={parents}
            value={parentId}
            onValueChange={setParentId}
          />
        </Field>
      )}
    </FormDialog>
  );
}

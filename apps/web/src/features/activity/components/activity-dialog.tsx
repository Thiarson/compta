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
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>{activity ? m.activity_edit() : m.activity_add()}</DialogTitle>
            <DialogDescription>
              {activity ? m.activity_edit_description() : m.activity_add_description()}
            </DialogDescription>
          </DialogHeader>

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

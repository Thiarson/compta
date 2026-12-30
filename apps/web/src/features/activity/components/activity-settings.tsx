import { useState } from 'react';
import { ArchiveIcon } from 'lucide-react';

import { EditableRow } from '@/components/editable-row';
import { LoadError } from '@/components/errors/load-error';
import { PageSkeleton } from '@/components/page-skeleton';
import { SettingsIntro } from '@/components/settings-intro';
import { Panel } from '@/components/ui/panel';
import { useActivities, type Activity } from '@/features/activity/activity.hooks';
import { ActivityDialog } from '@/features/activity/components/activity-dialog';
import { ArchiveActivityDialog } from '@/features/activity/components/archive-activity-dialog';
import { useFormDialog } from '@/hooks/use-form-dialog';
import { m } from '@/paraglide/messages';

export function ActivitySettings() {
  const { data, isPending, isError, refetch } = useActivities();
  const formDialog = useFormDialog<Activity>();
  const [archiveTarget, setArchiveTarget] = useState<Activity | null>(null);

  if (isPending) return <PageSkeleton />;
  if (isError) return <LoadError onRetry={refetch} />;

  const activities = data.filter(({ isArchived }) => !isArchived);

  return (
    <>
      <SettingsIntro
        text={m.activities_description()}
        actionLabel={m.activity_add()}
        onAction={() => formDialog.show()}
      />
      {activities.length > 0 ? (
        <Panel className="max-w-2xl">
          <ul aria-label={m.activities()}>
            {activities.map((activity) => (
              <EditableRow
                key={activity.id}
                name={activity.name}
                isChild={activity.parentId !== null}
                editLabel={m.activity_edit_named({ name: activity.fullName })}
                onEdit={() => formDialog.show(activity)}
                removal={{
                  label: m.activity_archive_named({ name: activity.fullName }),
                  icon: ArchiveIcon,
                  onClick: () => setArchiveTarget(activity),
                }}
              />
            ))}
          </ul>
        </Panel>
      ) : (
        <p className="text-muted-foreground">{m.activities_empty()}</p>
      )}

      <ActivityDialog
        key={`form-${formDialog.key}`}
        activity={formDialog.item}
        parents={activities.filter(({ parentId }) => parentId === null)}
        open={formDialog.open}
        onOpenChange={formDialog.setOpen}
      />
      <ArchiveActivityDialog
        key={`archive-${archiveTarget?.id}`}
        activity={archiveTarget}
        onClose={() => setArchiveTarget(null)}
      />
    </>
  );
}

import { useState } from 'react';
import { PlusIcon } from 'lucide-react';

import { LoadError } from '@/components/errors/load-error';
import { AppPage } from '@/components/layout/app-page';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useActivities, type Activity } from '@/features/activity/activity.hooks';
import { ActivityDialog } from '@/features/activity/components/activity-dialog';
import { ActivityList } from '@/features/activity/components/activity-list';
import { ActivityReport } from '@/features/activity/components/activity-report';
import { ArchiveActivityDialog } from '@/features/activity/components/archive-activity-dialog';
import { useCategories } from '@/features/category/category.hooks';
import { useFormDialog } from '@/hooks/use-form-dialog';
import { m } from '@/paraglide/messages';

export function ActivitiesPage() {
  const activitiesQuery = useActivities();
  const categoriesQuery = useCategories();
  const formDialog = useFormDialog<Activity>();
  const [archiveTarget, setArchiveTarget] = useState<Activity | null>(null);

  const queries = [activitiesQuery, categoriesQuery];
  const activities = activitiesQuery.data ?? [];
  const activeActivities = activities.filter((activity) => !activity.isArchived);

  function retry() {
    for (const query of queries) if (query.isError) query.refetch();
  }

  return (
    <AppPage
      title={m.activities()}
      action={
        <Button size="sm" onClick={() => formDialog.show()}>
          <PlusIcon />
          {m.activity_add()}
        </Button>
      }
    >
      {queries.some((query) => query.isPending) ? (
        <Skeleton className="h-40 rounded-xl" />
      ) : queries.some((query) => query.isError) ? (
        <LoadError onRetry={retry} />
      ) : (
        <>
          {activities.length > 0 && (
            <ActivityReport activities={activities} categories={categoriesQuery.data ?? []} />
          )}
          <ActivityList
            activities={activeActivities}
            onEdit={formDialog.show}
            onArchive={setArchiveTarget}
          />
        </>
      )}

      <ActivityDialog
        key={`form-${formDialog.key}`}
        activity={formDialog.item}
        parents={activeActivities.filter((activity) => activity.parentId === null)}
        open={formDialog.open}
        onOpenChange={formDialog.setOpen}
      />
      <ArchiveActivityDialog
        key={archiveTarget?.id}
        activity={archiveTarget}
        onClose={() => setArchiveTarget(null)}
      />
    </AppPage>
  );
}

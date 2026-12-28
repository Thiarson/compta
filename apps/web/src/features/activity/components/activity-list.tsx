import { ArchiveIcon, PencilIcon } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { m } from '@/paraglide/messages';

import type { Activity } from '@/features/activity/activity.hooks';

export function ActivityList({
  activities,
  onEdit,
  onArchive,
}: {
  activities: Activity[];
  onEdit: (activity: Activity) => void;
  onArchive: (activity: Activity) => void;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle level={2}>{m.activities_list()}</CardTitle>
        <CardDescription>{m.activities_description()}</CardDescription>
      </CardHeader>
      <CardContent>
        {activities.length > 0 ? (
          <ul aria-label={m.activities_list()} className="divide-y">
            {activities.map((activity) => (
              <li
                key={activity.id}
                className={cn(
                  'flex items-center gap-1 py-1.5',
                  activity.parentId !== null && 'pl-6',
                )}
              >
                <span className="min-w-0 flex-1 truncate">{activity.name}</span>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="text-muted-foreground"
                  aria-label={m.activity_edit_named({ name: activity.fullName })}
                  onClick={() => onEdit(activity)}
                >
                  <PencilIcon />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="text-muted-foreground"
                  aria-label={m.activity_archive_named({ name: activity.fullName })}
                  onClick={() => onArchive(activity)}
                >
                  <ArchiveIcon />
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted-foreground">{m.activities_empty()}</p>
        )}
      </CardContent>
    </Card>
  );
}

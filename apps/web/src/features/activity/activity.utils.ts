import { getLocale } from '@/paraglide/runtime';

import type { AllActivitiesResponse } from '@compta/contracts';
import type { Activity } from '@/features/activity/activity.hooks';

export const ALL_ACTIVITIES = 'all';

// By name, each parent followed by its children.
export function toActivityTree(activities: AllActivitiesResponse): Activity[] {
  const sorted = activities.toSorted((a, b) => a.name.localeCompare(b.name, getLocale()));

  return sorted
    .filter((activity) => activity.parentId === null)
    .flatMap((parent) => [
      { ...parent, fullName: parent.name },
      ...sorted
        .filter((activity) => activity.parentId === parent.id)
        .map((child) => ({ ...child, fullName: `${parent.name} / ${child.name}` })),
    ]);
}

// A parent includes its children, as in the report.
export function activityFilter(activities: Activity[], selectedId: string | null) {
  if (selectedId === ALL_ACTIVITIES) return () => true;

  const ids = new Set([
    selectedId,
    ...activities.filter(({ parentId }) => parentId && parentId === selectedId).map(({ id }) => id),
  ]);
  return ({ activityId }: { activityId: string | null }) => ids.has(activityId);
}

import { ItemSelect, type ItemSelectTriggerProps } from '@/components/item-select';
import { ALL_ACTIVITIES } from '@/features/activity/activity.utils';
import { m } from '@/paraglide/messages';

import type { Activity } from '@/features/activity/activity.hooks';

// A `null` value means no activity.
export function ActivitySelect({
  activities,
  withAll = false,
  ...props
}: {
  activities: Activity[];
  withAll?: boolean;
  value: string | null;
  onValueChange: (value: string | null) => void;
} & ItemSelectTriggerProps) {
  const items = [
    ...(withAll ? [{ value: ALL_ACTIVITIES, label: m.activities_all() }] : []),
    { value: null, label: m.activity_none() },
    ...activities.map(({ id, fullName, isArchived }) => ({
      value: id,
      label: isArchived ? m.activity_archived_named({ name: fullName }) : fullName,
    })),
  ];

  return <ItemSelect items={items} {...props} />;
}

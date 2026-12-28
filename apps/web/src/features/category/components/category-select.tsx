import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ALL_CATEGORIES } from '@/features/category/category.utils';
import { m } from '@/paraglide/messages';

import type { Category } from '@/features/category/category.hooks';
import type { ComponentProps } from 'react';

// A `null` value means uncategorized.
export function CategorySelect({
  categories,
  withAll = false,
  value,
  onValueChange,
  ...triggerProps
}: {
  categories: Category[];
  withAll?: boolean;
  value: string | null;
  onValueChange: (value: string | null) => void;
} & Pick<ComponentProps<typeof SelectTrigger>, 'id' | 'size' | 'className' | 'aria-label'>) {
  const items = [
    ...(withAll ? [{ value: ALL_CATEGORIES, label: m.categories_all() }] : []),
    { value: null, label: m.category_uncategorized() },
    ...categories.map(({ id, name, isArchived }) => ({
      value: id,
      label: isArchived ? m.category_archived_named({ name }) : name,
    })),
  ];

  return (
    <Select items={items} value={value} onValueChange={onValueChange}>
      <SelectTrigger {...triggerProps}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {items.map((item) => (
          <SelectItem key={item.value} value={item.value}>
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

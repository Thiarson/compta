import { ItemSelect, type ItemSelectTriggerProps } from '@/components/item-select';
import { ALL_CATEGORIES } from '@/features/category/category.utils';
import { m } from '@/paraglide/messages';

import type { Category } from '@/features/category/category.hooks';

// A `null` value means uncategorized.
export function CategorySelect({
  categories,
  withAll = false,
  ...props
}: {
  categories: Category[];
  withAll?: boolean;
  value: string | null;
  onValueChange: (value: string | null) => void;
} & ItemSelectTriggerProps) {
  const items = [
    ...(withAll ? [{ value: ALL_CATEGORIES, label: m.categories_all() }] : []),
    { value: null, label: m.category_uncategorized() },
    ...categories.map(({ id, name, isArchived }) => ({
      value: id,
      label: isArchived ? m.category_archived_named({ name }) : name,
    })),
  ];

  return <ItemSelect items={items} {...props} />;
}

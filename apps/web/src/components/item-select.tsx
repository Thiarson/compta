import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

import type { ComponentProps } from 'react';

export type ItemSelectTriggerProps = Pick<
  ComponentProps<typeof SelectTrigger>,
  'id' | 'size' | 'className' | 'aria-label'
>;

export function ItemSelect({
  items,
  value,
  onValueChange,
  ...triggerProps
}: {
  items: { value: string | null; label: string }[];
  value: string | null;
  onValueChange: (value: string | null) => void;
} & ItemSelectTriggerProps) {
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

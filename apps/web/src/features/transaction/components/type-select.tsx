import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { m } from '@/paraglide/messages';

import type { TransactionType } from '@/features/transaction/transaction.hooks';

export function TypeSelect({
  id,
  value,
  onValueChange,
}: {
  id: string;
  value: TransactionType;
  onValueChange: (type: TransactionType) => void;
}) {
  const items = [
    { value: 'income', label: m.income() },
    { value: 'expense', label: m.expense() },
  ];

  return (
    <Select
      items={items}
      value={value}
      onValueChange={(type) => onValueChange(type as TransactionType)}
    >
      <SelectTrigger id={id} className="w-full">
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

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { m } from '@/paraglide/messages';

import type { TransactionFormType } from '@/features/transaction/transaction.hooks';

const labels = { income: m.income, expense: m.expense, transfer: m.transfer };

export function TypeSelect<Type extends TransactionFormType>({
  id,
  types,
  value,
  onValueChange,
}: {
  id: string;
  types: readonly Type[];
  value: Type;
  onValueChange: (type: Type) => void;
}) {
  const items = types.map((type) => ({ value: type, label: labels[type]() }));

  return (
    <Select items={items} value={value} onValueChange={(type) => onValueChange(type as Type)}>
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

import { Toggle } from '@base-ui/react/toggle';
import { ToggleGroup } from '@base-ui/react/toggle-group';

import { cn } from '@/lib/utils';

export function SegmentedControl<Value extends string>({
  label,
  options,
  value,
  onValueChange,
  isFullWidth = false,
}: {
  label: string;
  options: { value: Value; label: string }[];
  value: Value;
  onValueChange: (value: Value) => void;
  isFullWidth?: boolean;
}) {
  return (
    <ToggleGroup
      aria-label={label}
      value={[value]}
      // pressing the active option would empty the group: one option always stays on
      onValueChange={([next]) => next && onValueChange(next as Value)}
      className={cn(
        'max-w-full flex-wrap gap-0.5 rounded-xl bg-track p-[3px]',
        isFullWidth ? 'flex' : 'inline-flex',
      )}
    >
      {options.map((option) => (
        <Toggle
          key={option.value}
          value={option.value}
          className={cn(
            'min-h-11 cursor-pointer rounded-[9px] text-base font-medium whitespace-nowrap data-pressed:bg-background data-pressed:font-semibold data-pressed:shadow-[0_0_0_1px_var(--input)]',
            isFullWidth ? 'flex-1 px-2' : 'px-4 max-sm:px-3',
          )}
        >
          {option.label}
        </Toggle>
      ))}
    </ToggleGroup>
  );
}

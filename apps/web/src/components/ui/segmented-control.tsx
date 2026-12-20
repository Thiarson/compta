import { Toggle } from '@base-ui/react/toggle';
import { ToggleGroup } from '@base-ui/react/toggle-group';

export function SegmentedControl<Value extends string>({
  label,
  options,
  value,
  onValueChange,
}: {
  label: string;
  options: { value: Value; label: string }[];
  value: Value;
  onValueChange: (value: Value) => void;
}) {
  return (
    <ToggleGroup
      aria-label={label}
      value={[value]}
      // pressing the active option would empty the group: one option always stays on
      onValueChange={([next]) => next && onValueChange(next as Value)}
      className="inline-flex rounded-lg bg-muted p-0.5"
    >
      {options.map((option) => (
        <Toggle
          key={option.value}
          value={option.value}
          className="cursor-pointer rounded-md px-2.5 py-1 text-sm font-medium whitespace-nowrap text-foreground/70 outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 data-pressed:bg-background data-pressed:text-foreground data-pressed:shadow-xs"
        >
          {option.label}
        </Toggle>
      ))}
    </ToggleGroup>
  );
}

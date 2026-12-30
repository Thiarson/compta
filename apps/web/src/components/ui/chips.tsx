import { Toggle } from '@base-ui/react/toggle';
import { ToggleGroup } from '@base-ui/react/toggle-group';

import type { ReactNode } from 'react';

export function Chips({
  labelledBy,
  options,
  value,
  onValueChange,
  children,
}: {
  labelledBy: string;
  options: { value: string; label: string }[];
  value: string | null;
  onValueChange: (value: string | null) => void;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      <ToggleGroup
        aria-labelledby={labelledBy}
        value={value === null ? [] : [value]}
        onValueChange={([next]) => onValueChange(next ?? null)}
        className="contents"
      >
        {options.map((option) => (
          <Toggle
            key={option.value}
            value={option.value}
            className="min-h-11 max-w-full cursor-pointer truncate rounded-lg border border-input bg-background px-3.5 text-base font-medium hover:bg-muted data-pressed:border-primary data-pressed:bg-accent data-pressed:text-accent-foreground"
          >
            {option.label}
          </Toggle>
        ))}
      </ToggleGroup>
      {children}
    </div>
  );
}

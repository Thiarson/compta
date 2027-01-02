import { useEffect, useRef, useState } from 'react';

import { Input } from '@/components/ui/input';
import { m } from '@/paraglide/messages';

export function SearchField({
  value,
  onValueChange,
}: {
  value: string;
  onValueChange: (value: string) => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [initialValue] = useState(value);

  // The URL follows what is typed with a delay, so it only fills the field when changed elsewhere.
  useEffect(() => {
    const input = ref.current;
    if (input && input !== document.activeElement) input.value = value;
  }, [value]);

  return (
    <Input
      ref={ref}
      type="search"
      aria-label={m.search_label()}
      placeholder={m.search_placeholder()}
      defaultValue={initialValue}
      onChange={(event) => onValueChange(event.target.value)}
      className="md:max-w-64"
    />
  );
}

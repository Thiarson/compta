import * as React from 'react';
import { Input as InputPrimitive } from '@base-ui/react/input';

import { cn } from '@/lib/utils';

function Input({ className, type, ...props }: React.ComponentProps<'input'>) {
  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      // the browser only opens the calendar from its small icon
      onClick={type === 'date' ? (event) => event.currentTarget.showPicker() : undefined}
      className={cn(
        'min-h-[46px] w-full min-w-0 rounded-lg border border-field bg-background px-3.5 font-medium placeholder:font-normal placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive',
        type === 'date' && 'cursor-pointer',
        className,
      )}
      {...props}
    />
  );
}

export { Input };

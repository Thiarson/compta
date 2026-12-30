import { Button } from '@/components/ui/button';
import { DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { FieldError } from '@/components/ui/field';
import { cn } from '@/lib/utils';
import { m } from '@/paraglide/messages';

import type { ComponentProps, ReactNode } from 'react';

export type FormPanelProps = {
  title: string;
  description?: string;
  submitLabel: string;
  isSubmitDisabled: boolean;
  error?: string | null;
  children: ReactNode;
} & Pick<ComponentProps<'form'>, 'onSubmit' | 'noValidate' | 'className'>;

// The form inside a dialog or a sheet: only the fields scroll, so the buttons stay visible.
export function FormPanel({
  title,
  description,
  submitLabel,
  isSubmitDisabled,
  error,
  children,
  className,
  onCancel,
  ...formProps
}: FormPanelProps & { onCancel: () => void }) {
  return (
    <form
      className={cn('flex min-h-0 flex-1 flex-col [--panel-padding:--spacing(6)]', className)}
      {...formProps}
    >
      <DialogHeader className="px-(--panel-padding) pt-(--panel-padding)">
        <DialogTitle>{title}</DialogTitle>
        {description && <DialogDescription>{description}</DialogDescription>}
      </DialogHeader>
      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto overscroll-contain px-(--panel-padding) py-5">
        {children}
      </div>
      <div className="flex flex-col gap-3 border-t px-(--panel-padding) pt-3 pb-[max(--spacing(4),env(safe-area-inset-bottom))]">
        {error && <FieldError>{error}</FieldError>}
        {/* on one line, to leave room above a phone keyboard */}
        <DialogFooter className="flex-row">
          <Button variant="outline" onClick={onCancel}>
            {m.cancel()}
          </Button>
          <Button type="submit" className="max-sm:flex-1" disabled={isSubmitDisabled}>
            {submitLabel}
          </Button>
        </DialogFooter>
      </div>
    </form>
  );
}

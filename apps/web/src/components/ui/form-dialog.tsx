import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { FieldError } from '@/components/ui/field';

import type { ComponentProps, ReactNode } from 'react';

export function FormDialog({
  open,
  onOpenChange,
  title,
  description,
  submitLabel,
  isSubmitDisabled,
  error,
  children,
  ...formProps
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  submitLabel: string;
  isSubmitDisabled: boolean;
  error?: string | null;
  children: ReactNode;
} & Pick<ComponentProps<'form'>, 'onSubmit' | 'noValidate'>) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
        <form className="flex flex-col gap-4" {...formProps}>
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </DialogHeader>
          {children}
          {error && <FieldError>{error}</FieldError>}
          <DialogFooter showCloseButton>
            <Button type="submit" disabled={isSubmitDisabled}>
              {submitLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

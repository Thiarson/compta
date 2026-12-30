import * as React from 'react';
import { Dialog as SheetPrimitive } from '@base-ui/react/dialog';

import { useCloseOnBack } from '@/hooks/use-close-on-back';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { XIcon } from 'lucide-react';
import { m } from '@/paraglide/messages';

function Sheet({ ...props }: SheetPrimitive.Root.Props) {
  const actionsRef = useCloseOnBack(props.open);
  return <SheetPrimitive.Root data-slot="sheet" actionsRef={actionsRef} {...props} />;
}

function SheetPortal({ ...props }: SheetPrimitive.Portal.Props) {
  return <SheetPrimitive.Portal data-slot="sheet-portal" {...props} />;
}

function SheetOverlay({ className, ...props }: SheetPrimitive.Backdrop.Props) {
  return (
    <SheetPrimitive.Backdrop
      data-slot="sheet-overlay"
      className={cn(
        'fixed inset-0 z-50 bg-overlay transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0',
        className,
      )}
      {...props}
    />
  );
}

function SheetContent({ className, children, ...props }: SheetPrimitive.Popup.Props) {
  return (
    <SheetPortal>
      <SheetOverlay />
      <SheetPrimitive.Popup
        data-slot="sheet-content"
        className={cn(
          'fixed inset-y-0 right-0 z-50 flex w-full flex-col gap-6 overflow-y-auto bg-popover p-5 text-popover-foreground transition duration-200 ease-in-out outline-none data-ending-style:translate-x-10 data-ending-style:opacity-0 data-starting-style:translate-x-10 data-starting-style:opacity-0 sm:w-120 sm:p-8',
          className,
        )}
        {...props}
      >
        {children}
        <SheetCloseButton className="absolute top-3 right-3 sm:top-6 sm:right-8" />
      </SheetPrimitive.Popup>
    </SheetPortal>
  );
}

function SheetCloseButton({ className }: { className?: string }) {
  return (
    <SheetPrimitive.Close render={<Button variant="ghost" size="icon" className={className} />}>
      <XIcon className="size-5" />
      <span className="sr-only">{m.close()}</span>
    </SheetPrimitive.Close>
  );
}

function SheetHeader({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="sheet-header"
      className={cn('flex flex-col gap-1 pr-12', className)}
      {...props}
    />
  );
}

function SheetFooter({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div data-slot="sheet-footer" className={cn('flex flex-wrap gap-2', className)} {...props} />
  );
}

function SheetTitle({ className, ...props }: SheetPrimitive.Title.Props) {
  return (
    <SheetPrimitive.Title
      data-slot="sheet-title"
      className={cn('font-heading text-2xl leading-tight font-semibold', className)}
      {...props}
    />
  );
}

function SheetDescription({ className, ...props }: SheetPrimitive.Description.Props) {
  return (
    <SheetPrimitive.Description
      data-slot="sheet-description"
      className={cn('text-muted-foreground', className)}
      {...props}
    />
  );
}

export {
  Sheet,
  SheetCloseButton,
  SheetContent,
  SheetHeader,
  SheetFooter,
  SheetTitle,
  SheetDescription,
};

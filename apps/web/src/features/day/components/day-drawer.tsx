import { Dialog } from '@base-ui/react/dialog';

import { SheetCloseButton } from '@/components/ui/sheet';
import { useIsMobile } from '@/hooks/use-mobile';

import type { ReactNode } from 'react';

// On the right like the other panels, but not modal on a wide screen: the calendar of the sidebar stays
// usable to go from day to day.
export function DayDrawer({
  open,
  title,
  navigation,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  navigation?: ReactNode;
  onClose: () => void;
  children: ReactNode;
}) {
  const isMobile = useIsMobile();

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => !next && onClose()}
      modal={isMobile}
      disablePointerDismissal
    >
      <Dialog.Portal>
        <Dialog.Backdrop
          onClick={onClose}
          className="fixed inset-y-0 right-0 left-0 z-40 bg-overlay transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0 md:left-66"
        />
        <Dialog.Popup className="fixed inset-y-0 right-0 z-40 flex w-full flex-col gap-6 overflow-y-auto bg-popover p-5 text-popover-foreground transition duration-200 ease-in-out outline-none data-ending-style:translate-x-10 data-ending-style:opacity-0 data-starting-style:translate-x-10 data-starting-style:opacity-0 md:w-120 md:p-8">
          <div className="flex min-h-11 items-center gap-1 pr-10 md:pr-12">
            <Dialog.Title aria-live="polite" className="min-w-0 flex-1 text-2xl leading-tight">
              {title}
            </Dialog.Title>
            {navigation}
          </div>
          {children}
          <SheetCloseButton className="absolute top-5 right-3 md:top-8 md:right-8" />
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

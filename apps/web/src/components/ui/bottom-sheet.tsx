import { Drawer } from '@base-ui/react/drawer';

import { useCloseOnBack } from '@/hooks/use-close-on-back';

import type { ReactNode } from 'react';

export function BottomSheet({
  open,
  onOpenChange,
  children,
}: Pick<Drawer.Root.Props, 'onOpenChange'> & { open: boolean; children: ReactNode }) {
  const actionsRef = useCloseOnBack(open);

  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange} actionsRef={actionsRef}>
      <Drawer.VirtualKeyboardProvider>
        <Drawer.Portal>
          <Drawer.Backdrop className="fixed inset-0 z-50 bg-overlay opacity-[calc(1-var(--drawer-swipe-progress))] transition-opacity duration-300 data-ending-style:opacity-0 data-starting-style:opacity-0 data-swiping:duration-0" />
          <Drawer.Viewport className="fixed inset-0 z-50 flex items-end justify-center pb-(--drawer-keyboard-inset,0px)">
            <Drawer.Popup className="flex max-h-[calc(100%-2rem)] w-full max-w-lg translate-y-(--drawer-swipe-movement-y) flex-col rounded-t-xl bg-popover text-popover-foreground transition-transform duration-300 ease-out outline-none data-ending-style:translate-y-full data-starting-style:translate-y-full data-swiping:duration-0 data-swiping:select-none">
              <div
                aria-hidden="true"
                className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-field"
              />
              <Drawer.Content className="flex min-h-0 flex-1 flex-col">{children}</Drawer.Content>
            </Drawer.Popup>
          </Drawer.Viewport>
        </Drawer.Portal>
      </Drawer.VirtualKeyboardProvider>
    </Drawer.Root>
  );
}

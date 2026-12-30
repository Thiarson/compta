import { DiscardDialog } from '@/components/ui/discard-dialog';
import { FormPanel, type FormPanelProps } from '@/components/ui/form-panel';
import { Sheet, SheetContent } from '@/components/ui/sheet';
import { useDiscardGuard } from '@/hooks/use-discard-guard';
import { useKeyboardInset } from '@/hooks/use-keyboard-inset';

export function FormSheet({
  open,
  onOpenChange,
  values,
  ...panelProps
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  // everything the user can change, to ask before losing it
  values: unknown[];
} & FormPanelProps) {
  const { requestOpenChange, discardDialog } = useDiscardGuard({ open, onOpenChange, values });
  const keyboardInset = useKeyboardInset();

  return (
    <Sheet open={open} onOpenChange={requestOpenChange}>
      <SheetContent className="gap-0 overflow-hidden p-0 sm:p-0" style={{ bottom: keyboardInset }}>
        <FormPanel
          {...panelProps}
          className="[--panel-padding:--spacing(5)] sm:[--panel-padding:--spacing(8)]"
          onCancel={() => requestOpenChange(false)}
        />
        <DiscardDialog {...discardDialog} />
      </SheetContent>
    </Sheet>
  );
}

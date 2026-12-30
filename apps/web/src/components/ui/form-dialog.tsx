import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { DiscardDialog } from '@/components/ui/discard-dialog';
import { FormPanel, type FormPanelProps } from '@/components/ui/form-panel';
import { useDiscardGuard } from '@/hooks/use-discard-guard';
import { useIsMobile } from '@/hooks/use-mobile';

export function FormDialog({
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
  const isMobile = useIsMobile();
  const { requestOpenChange, discardDialog } = useDiscardGuard({ open, onOpenChange, values });
  const content = (
    <>
      <FormPanel {...panelProps} onCancel={() => requestOpenChange(false)} />
      <DiscardDialog {...discardDialog} />
    </>
  );

  if (isMobile) {
    return (
      <BottomSheet open={open} onOpenChange={requestOpenChange}>
        {content}
      </BottomSheet>
    );
  }
  return (
    <Dialog open={open} onOpenChange={requestOpenChange}>
      <DialogContent className="flex max-h-[calc(100dvh-2rem)] flex-col gap-0 overflow-hidden p-0">
        {content}
      </DialogContent>
    </Dialog>
  );
}

import { useState } from 'react';

export function useIsDirty(values: unknown[]) {
  const current = JSON.stringify(values);
  const [initial] = useState(current);
  return current !== initial;
}

export function useDiscardGuard({
  open,
  onOpenChange,
  values,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  values: unknown[];
}) {
  const isDirty = useIsDirty(values);
  const [isAsking, setIsAsking] = useState(false);

  function requestOpenChange(next: boolean, details?: { cancel: () => void }) {
    if (next || !isDirty) {
      onOpenChange(next);
      return;
    }
    // a swiped sheet comes back
    details?.cancel();
    setIsAsking(true);
  }

  return {
    requestOpenChange,
    discardDialog: {
      open: open && isAsking,
      onKeep: () => setIsAsking(false),
      onDiscard: () => {
        setIsAsking(false);
        onOpenChange(false);
      },
    },
  };
}

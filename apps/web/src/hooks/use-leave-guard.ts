import { useState } from 'react';
import { useBlocker, useRouter } from '@tanstack/react-router';

import { useIsDirty } from '@/hooks/use-discard-guard';

export function useLeaveGuard(values: unknown[]) {
  const router = useRouter();
  const isDirty = useIsDirty(values);
  const [leave, setLeave] = useState<(() => void) | null>(null);

  useBlocker({
    disabled: !isDirty,
    shouldBlockFn: ({ current, next, action }) => {
      // a panel opened over the page
      if (next.pathname === current.pathname) return false;

      setLeave(() => () => {
        if (action === 'BACK') router.history.back({ ignoreBlocker: true });
        else void router.navigate({ to: next.pathname, search: next.search, ignoreBlocker: true });
      });
      return true;
    },
  });

  return {
    requestLeave: (onLeave: () => void) => (isDirty ? setLeave(() => onLeave) : onLeave()),
    discardDialog: {
      open: leave !== null,
      onKeep: () => setLeave(null),
      onDiscard: () => {
        setLeave(null);
        leave?.();
      },
    },
  };
}

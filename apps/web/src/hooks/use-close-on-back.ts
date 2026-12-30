import { createContext, useContext, useEffect, useRef } from 'react';

import type { PanelHistory } from '@/lib/panel-history';

export const PanelHistoryContext = createContext<PanelHistory | null>(null);

// Gives the `actionsRef` of a dialog that Back closes on a phone.
export function useCloseOnBack(open = false) {
  const history = useContext(PanelHistoryContext);
  const actionsRef = useRef<{ unmount: () => void; close: () => void }>(null);

  useEffect(
    () => (open ? history?.add(() => actionsRef.current?.close()) : undefined),
    [history, open],
  );

  return actionsRef;
}

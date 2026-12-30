import { isMobileWidth } from '@/hooks/use-mobile';

import type { AnyRouter, RouterHistory } from '@tanstack/react-router';

declare module '@tanstack/react-router' {
  interface HistoryState {
    isPanel?: boolean;
  }
}

export type PanelHistory = ReturnType<typeof createPanelHistory>;

// On a phone, one history entry stands for all the opened panels, so that Back closes the top one
// instead of leaving the page.
export function createPanelHistory(router: AnyRouter) {
  const history: RouterHistory = router.history;
  const panels: (() => void)[] = [];
  // going back takes a moment, in which another panel can open
  let isLeaving = false;

  const hasEntry = () => history.location.state.isPanel === true;

  function sync() {
    if (isLeaving) return;
    if (panels.length > 0 && !hasEntry() && isMobileWidth()) {
      void router.navigate({
        to: '.',
        search: true,
        hash: true,
        state: (previous: object) => ({ ...previous, isPanel: true }),
        resetScroll: false,
        ignoreBlocker: true,
      });
    } else if (panels.length === 0 && hasEntry()) {
      isLeaving = true;
      history.back({ ignoreBlocker: true });
    }
  }

  return {
    start: () =>
      history.subscribe(({ action: { type } }) => {
        if (type !== 'BACK' && type !== 'GO') return;
        if (isLeaving) {
          isLeaving = false;
          sync();
        } else if (panels.length > 0 && !hasEntry()) {
          panels.at(-1)?.();
          // some panels stay open, such as a form asking about unsaved changes
          setTimeout(sync);
        }
      }),
    add(close: () => void) {
      panels.push(close);
      // later, as a panel often closes to open another
      queueMicrotask(sync);
      return () => {
        panels.splice(panels.indexOf(close), 1);
        queueMicrotask(sync);
      };
    },
  };
}

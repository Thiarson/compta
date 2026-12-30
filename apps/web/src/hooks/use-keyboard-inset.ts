import { useSyncExternalStore } from 'react';

function subscribe(callback: () => void) {
  const viewport = window.visualViewport;
  viewport?.addEventListener('resize', callback);
  viewport?.addEventListener('scroll', callback);
  return () => {
    viewport?.removeEventListener('resize', callback);
    viewport?.removeEventListener('scroll', callback);
  };
}

function getSnapshot() {
  const viewport = window.visualViewport;
  // zooming in also makes the visible part smaller
  if (!viewport || viewport.scale !== 1) return 0;
  return Math.max(0, Math.round(window.innerHeight - viewport.height - viewport.offsetTop));
}

// The height an iPhone keyboard hides at the bottom. Other browsers resize the page (see index.html).
export function useKeyboardInset() {
  return useSyncExternalStore(subscribe, getSnapshot);
}

import { useEffect, useEffectEvent } from 'react';

// Ctrl+K (⌘K on a Mac) opens the search.
export function useSearchShortcut(onOpen: () => void, enabled: boolean) {
  const handleKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (!enabled || !(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'k') return;
    // the browser's own shortcut would focus its search bar
    event.preventDefault();
    // never stack it on top of another dialog
    if (!document.querySelector('[role="dialog"], [role="alertdialog"]')) onOpen();
  });

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);
}

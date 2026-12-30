import { useCallback, useEffect, useRef } from 'react';
import { getRouteApi, useLocation, useNavigate, useRouter } from '@tanstack/react-router';

declare module '@tanstack/react-router' {
  interface HistoryState {
    isDayPushed?: boolean;
  }
}

const route = getRouteApi('/_authenticated');

// Kept in the URL, so that Back closes the day, and links to another page leave it.
export function useOpenedDay() {
  const router = useRouter();
  const navigate = useNavigate();
  const openedDay = route.useSearch({ select: ({ opened }) => opened }) ?? null;
  const isPushed = useLocation({ select: ({ state }) => state.isDayPushed ?? false });
  const isPanel = useLocation({ select: ({ state }) => state.isPanel ?? false });
  const isOpened = openedDay !== null;

  // going back takes a moment, in which a second click would leave the page
  const isClosing = useRef(false);
  useEffect(() => {
    isClosing.current = false;
  }, [openedDay]);

  const openDay = useCallback(
    (date: string) =>
      void navigate({
        to: '.',
        search: (previous) => ({ ...previous, opened: date }),
        // one step back closes the day, however many were seen, and the panel it was opened from is
        // left behind
        replace: isOpened || isPanel,
        state: isOpened ? true : { isDayPushed: true },
        resetScroll: false,
      }),
    [navigate, isOpened, isPanel],
  );

  function closeDay() {
    if (!isOpened || isClosing.current) return;
    isClosing.current = true;

    if (isPushed) router.history.back();
    else
      void navigate({
        to: '.',
        search: (previous) => ({ ...previous, opened: undefined }),
        replace: true,
        resetScroll: false,
      });
  }

  return { openedDay, openDay, closeDay };
}

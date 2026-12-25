import { Outlet } from '@tanstack/react-router';
import { TanStackRouterDevtools } from '@tanstack/react-router-devtools';
import { Toaster } from 'sonner';
import { m } from '@/paraglide/messages';

export function RootLayout() {
  return (
    <>
      <Outlet />
      <Toaster
        theme="system"
        richColors
        closeButton
        toastOptions={{ closeButtonAriaLabel: m.toast_close() }}
      />
      {import.meta.env.DEV && <TanStackRouterDevtools />}
    </>
  );
}

import { Outlet } from '@tanstack/react-router';
import { TanStackRouterDevtools } from '@tanstack/react-router-devtools';
import { Toaster } from 'sonner';
import { m } from '@/paraglide/messages';

export function RootLayout() {
  return (
    <>
      <Outlet />
      <Toaster
        theme="light"
        richColors
        closeButton
        // above the bottom navigation of a phone
        mobileOffset={{ bottom: 96 }}
        toastOptions={{ closeButtonAriaLabel: m.toast_close() }}
      />
      {import.meta.env.DEV && <TanStackRouterDevtools />}
    </>
  );
}

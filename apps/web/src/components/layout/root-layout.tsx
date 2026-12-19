import { Outlet } from '@tanstack/react-router';
import { TanStackRouterDevtools } from '@tanstack/react-router-devtools';
import { Toaster } from 'sonner';

export function RootLayout() {
  return (
    <>
      <Outlet />
      <Toaster theme="system" richColors closeButton />
      {import.meta.env.DEV && <TanStackRouterDevtools />}
    </>
  );
}

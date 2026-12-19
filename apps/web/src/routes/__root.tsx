import { createRootRouteWithContext } from '@tanstack/react-router';

import { NotFound } from '@/components/errors/not-found';
import { ErrorPage } from '@/components/errors/error-page';
import { RootLayout } from '@/components/layout/root-layout';

import type { QueryClient } from '@tanstack/react-query';

interface RouterContext {
  queryClient: QueryClient;
}

export const Route = createRootRouteWithContext<RouterContext>()({
  component: RootLayout,
  notFoundComponent: NotFound,
  errorComponent: ErrorPage,
});

import { createFileRoute, redirect } from '@tanstack/react-router';

import { AppShell } from '@/components/layout/app-shell';
import { ApiError } from '@/lib/api-error';
import { sessionQueryOptions } from '@/features/auth/auth.queries';
import { isDay } from '@/features/transaction/transaction.search';

export const Route = createFileRoute('/_authenticated')({
  // the day opened over the page
  validateSearch: ({ opened }): { opened?: string } => ({
    opened: typeof opened === 'string' && isDay(opened) ? opened : undefined,
  }),
  beforeLoad: async ({ context, location }) => {
    let user;
    try {
      user = await context.queryClient.ensureQueryData(sessionQueryOptions);
    } catch (error) {
      // Any other failure (API down, network error) must not look like a logout
      if (!(error instanceof ApiError && error.status === 401)) throw error;

      throw redirect({
        to: '/login',
        search: { redirect: location.href },
      });
    }

    if (!user.emailVerifiedAt) {
      throw redirect({
        to: '/verify-email',
        search: { redirect: location.href },
      });
    }
  },
  component: AppShell,
});

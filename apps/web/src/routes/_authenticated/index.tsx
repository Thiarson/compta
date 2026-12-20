import { createFileRoute, redirect } from '@tanstack/react-router';
import { accountQueryOptions } from '@/features/account/account.hooks';

import { DashboardPage } from '@/pages/Dashboard';

export const Route = createFileRoute('/_authenticated/')({
  beforeLoad: async ({ context }) => {
    const accounts = await context.queryClient.ensureQueryData(accountQueryOptions);
    if (accounts.length > 0) {
      throw redirect({
        to: '/accounts/$accountId',
        params: { accountId: accounts[0].id },
        replace: true,
      });
    }
  },
  component: DashboardPage,
});

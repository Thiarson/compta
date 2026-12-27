import { createFileRoute, redirect } from '@tanstack/react-router';
import { accountQueryOptions } from '@/features/account/account.hooks';
import { validateDashboardSearch } from '@/features/dashboard/dashboard.search';

import { DashboardPage } from '@/pages/Dashboard';

export const Route = createFileRoute('/_authenticated/')({
  validateSearch: validateDashboardSearch,
  beforeLoad: async ({ context, search }) => {
    const accounts = await context.queryClient.ensureQueryData(accountQueryOptions);
    if (accounts.length > 0) {
      throw redirect({
        to: '/accounts/$accountId',
        params: { accountId: accounts[0].id },
        search,
        replace: true,
      });
    }
  },
  component: DashboardPage,
});

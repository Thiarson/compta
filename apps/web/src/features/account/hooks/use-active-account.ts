import { useParams } from '@tanstack/react-router';

import { useAccount } from '@/features/account/account.hooks';

// The account named in the URL, or else the first one.
export function useActiveAccount() {
  const accountsQuery = useAccount();
  const { accountId } = useParams({ strict: false });

  const accounts = accountsQuery.data;
  const activeAccount = accounts?.find((account) => account.id === accountId) ?? accounts?.[0];

  return { accountsQuery, accounts, activeAccount };
}

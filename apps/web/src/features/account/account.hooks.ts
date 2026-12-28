import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { transactionKeys } from '@/features/transaction/transaction.hooks';
import { accountApi } from './account.api';

import type { QueryClient } from '@tanstack/react-query';
import type { AllAccountsResponse, UpdateAccountBody } from '@compta/contracts';

export type Account = AllAccountsResponse[number];

const accountKeys = {
  accounts: () => ['account'] as const,
};

export const accountQueryOptions = queryOptions({
  queryKey: accountKeys.accounts(),
  queryFn: accountApi.allAccounts,
});

export function useAccount() {
  return useQuery(accountQueryOptions);
}

// An opening balance is also listed as a transaction.
function refreshAccounts(queryClient: QueryClient) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: accountKeys.accounts() }),
    queryClient.invalidateQueries({ queryKey: transactionKeys.transactions() }),
  ]);
}

export function useCreateAccount() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: accountApi.createNewAccount,
    // returned so the mutation stays pending until the lists are refetched
    onSuccess: () => refreshAccounts(queryClient),
  });
}

export function useUpdateAccount() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: UpdateAccountBody }) =>
      accountApi.updateAccount(id, body),
    onSuccess: () => refreshAccounts(queryClient),
  });
}

export function useDeleteAccount() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: accountApi.deleteAccount,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: accountKeys.accounts() }),
  });
}

export function createAccountDeletedHandler(
  accounts: AllAccountsResponse | undefined,
  activeAccountId: string | undefined,
  onSelect: (accountId: string) => void,
) {
  return function handleAccountDeleted(deletedId: string) {
    if (deletedId !== activeAccountId) return;

    const next = accounts?.find((account) => account.id !== deletedId);
    if (next) onSelect(next.id);
  };
}

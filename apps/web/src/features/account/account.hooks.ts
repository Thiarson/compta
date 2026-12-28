import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { accountApi } from './account.api';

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

export function useCreateAccount() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: accountApi.createNewAccount,
    // returned so the mutation stays pending until the list is refetched
    onSuccess: () => queryClient.invalidateQueries({ queryKey: accountKeys.accounts() }),
  });
}

export function useUpdateAccount() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: UpdateAccountBody }) =>
      accountApi.updateAccount(id, body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: accountKeys.accounts() }),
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

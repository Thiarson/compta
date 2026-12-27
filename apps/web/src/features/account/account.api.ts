import { apiFetch } from '@/lib/api-client';

import type {
  CreateAccountResponse,
  AllAccountsResponse,
  CreateAccountBody,
  UpdateAccountBody,
  UpdateAccountResponse,
} from '@compta/contracts';

export const accountApi = {
  allAccounts: () => apiFetch<AllAccountsResponse>('/accounts'),

  createNewAccount: (body: CreateAccountBody) =>
    apiFetch<CreateAccountResponse>('/accounts', { method: 'POST', body }),

  updateAccount: (id: string, body: UpdateAccountBody) =>
    apiFetch<UpdateAccountResponse>(`/accounts/${id}`, { method: 'PUT', body }),

  deleteAccount: (id: string) => apiFetch<void>(`/accounts/${id}`, { method: 'DELETE' }),
};

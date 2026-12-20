import { apiFetch } from '@/lib/api-client';

import type {
  AddTransactionBody,
  AddTransactionResponse,
  AllTransactionResponse,
  UpdateTransactionBody,
  UpdateTransactionResponse,
} from '@compta/contracts';

export const transactionApi = {
  allTransactions: () => apiFetch<AllTransactionResponse>('/transactions'),

  createNewTransaction: (body: AddTransactionBody) =>
    apiFetch<AddTransactionResponse>('/transactions', { method: 'POST', body }),

  updateTransaction: (id: string, body: UpdateTransactionBody) =>
    apiFetch<UpdateTransactionResponse>(`/transactions/${id}`, { method: 'PUT', body }),

  exportWorkbook: () => apiFetch<Blob>('/export', { responseType: 'blob' }),

  deleteTransaction: (id: string) => apiFetch<void>(`/transactions/${id}`, { method: 'DELETE' }),
};

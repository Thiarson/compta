import { apiFetch } from '@/lib/api-client';

import type {
  AddTransactionBody,
  AddTransactionResponse,
  AddTransferBody,
  AllTransactionResponse,
  UpdateTransactionBody,
  UpdateTransactionResponse,
  UpdateTransferBody,
} from '@compta/contracts';

export const transactionApi = {
  allTransactions: () => apiFetch<AllTransactionResponse>('/transactions'),

  createNewTransaction: (body: AddTransactionBody) =>
    apiFetch<AddTransactionResponse>('/transactions', { method: 'POST', body }),

  updateTransaction: (id: string, body: UpdateTransactionBody) =>
    apiFetch<UpdateTransactionResponse>(`/transactions/${id}`, { method: 'PUT', body }),

  createTransfer: (body: AddTransferBody) =>
    apiFetch<AddTransactionResponse>('/transactions/transfers', { method: 'POST', body }),

  updateTransfer: (id: string, body: UpdateTransferBody) =>
    apiFetch<UpdateTransactionResponse>(`/transactions/transfers/${id}`, { method: 'PUT', body }),

  exportWorkbook: () => apiFetch<Blob>('/export', { responseType: 'blob' }),

  deleteTransaction: (id: string) => apiFetch<void>(`/transactions/${id}`, { method: 'DELETE' }),
};

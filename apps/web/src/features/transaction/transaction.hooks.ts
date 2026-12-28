import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { downloadFile, toIsoDate } from '@/lib/utils';
import { transactionApi } from './transaction.api';

import type {
  AddTransactionBody,
  AddTransferBody,
  AllTransactionResponse,
  TransactionType,
} from '@compta/contracts';

export type { TransactionType };

export type TransactionFormType = TransactionType | 'transfer';

export type Transaction = AllTransactionResponse[number];

export type EditableTransaction = Transaction & { type: TransactionFormType };

export type TransactionInput = AddTransactionBody | (AddTransferBody & { type: 'transfer' });

export const transactionKeys = {
  transactions: () => ['transaction'] as const,
};

const transactionQueryOptions = queryOptions({
  queryKey: transactionKeys.transactions(),
  queryFn: transactionApi.allTransactions,
});

export function useTransactions() {
  return useQuery(transactionQueryOptions);
}

export function useCreateTransaction() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (body: TransactionInput) =>
      body.type === 'transfer'
        ? transactionApi.createTransfer(body)
        : transactionApi.createNewTransaction(body),
    // returned so the mutation stays pending until the list is refetched
    onSuccess: () => queryClient.invalidateQueries({ queryKey: transactionKeys.transactions() }),
  });
}

export function useUpdateTransaction() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: TransactionInput }) =>
      body.type === 'transfer'
        ? transactionApi.updateTransfer(id, body)
        : transactionApi.updateTransaction(id, body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: transactionKeys.transactions() }),
  });
}

export function useDeleteTransaction() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => transactionApi.deleteTransaction(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: transactionKeys.transactions() }),
  });
}

async function downloadWorkbook() {
  const file = await transactionApi.exportWorkbook();
  downloadFile(file, `compta-${toIsoDate(new Date())}.xlsx`);
}

export function useExportWorkbook() {
  return useMutation({ mutationFn: downloadWorkbook });
}

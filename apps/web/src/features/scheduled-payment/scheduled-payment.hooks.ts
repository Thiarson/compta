import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { transactionKeys } from '@/features/transaction/transaction.hooks';
import { scheduledPaymentApi } from './scheduled-payment.api';

import type {
  AllScheduledPaymentsResponse,
  PayScheduledPaymentBody,
  UpdateScheduledPaymentBody,
} from '@compta/contracts';

export type ScheduledPayment = AllScheduledPaymentsResponse[number];

const scheduledPaymentKeys = {
  payments: () => ['scheduled-payment'] as const,
};

const scheduledPaymentQueryOptions = queryOptions({
  queryKey: scheduledPaymentKeys.payments(),
  queryFn: scheduledPaymentApi.allPayments,
});

export function useScheduledPayments() {
  return useQuery(scheduledPaymentQueryOptions);
}

export function useCreateScheduledPayment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: scheduledPaymentApi.createPayment,
    // returned so the mutation stays pending until the list is refetched
    onSuccess: () => queryClient.invalidateQueries({ queryKey: scheduledPaymentKeys.payments() }),
  });
}

export function useUpdateScheduledPayment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: UpdateScheduledPaymentBody }) =>
      scheduledPaymentApi.updatePayment(id, body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: scheduledPaymentKeys.payments() }),
  });
}

export function useDeleteScheduledPayment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: scheduledPaymentApi.deletePayment,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: scheduledPaymentKeys.payments() }),
  });
}

export function usePayScheduledPayment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: PayScheduledPaymentBody }) =>
      scheduledPaymentApi.pay(id, body),
    // also after an error: the payment may have been paid from another tab
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: scheduledPaymentKeys.payments() }),
        queryClient.invalidateQueries({ queryKey: transactionKeys.transactions() }),
      ]),
  });
}

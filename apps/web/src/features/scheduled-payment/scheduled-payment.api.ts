import { apiFetch } from '@/lib/api-client';

import type {
  AllScheduledPaymentsResponse,
  CreateScheduledPaymentBody,
  CreateScheduledPaymentResponse,
  PayScheduledPaymentBody,
  UpdateScheduledPaymentBody,
  UpdateScheduledPaymentResponse,
} from '@compta/contracts';

export const scheduledPaymentApi = {
  allPayments: () => apiFetch<AllScheduledPaymentsResponse>('/scheduled-payments'),

  createPayment: (body: CreateScheduledPaymentBody) =>
    apiFetch<CreateScheduledPaymentResponse>('/scheduled-payments', { method: 'POST', body }),

  updatePayment: (id: string, body: UpdateScheduledPaymentBody) =>
    apiFetch<UpdateScheduledPaymentResponse>(`/scheduled-payments/${id}`, { method: 'PUT', body }),

  deletePayment: (id: string) => apiFetch<void>(`/scheduled-payments/${id}`, { method: 'DELETE' }),

  pay: (id: string, body: PayScheduledPaymentBody) =>
    apiFetch<void>(`/scheduled-payments/${id}/pay`, { method: 'POST', body }),
};

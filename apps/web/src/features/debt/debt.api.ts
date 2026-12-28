import { apiFetch } from '@/lib/api-client';

import type {
  AllDebtsResponse,
  CreateDebtResponse,
  CreateLoanBody,
  CreatePaidForMeBody,
  RepayDebtBody,
  UpdateDebtBody,
} from '@compta/contracts';

export const debtApi = {
  allDebts: () => apiFetch<AllDebtsResponse>('/debts'),

  createLoan: (body: CreateLoanBody) =>
    apiFetch<CreateDebtResponse>('/debts/loans', { method: 'POST', body }),

  createPaidForMe: (body: CreatePaidForMeBody) =>
    apiFetch<CreateDebtResponse>('/debts/paid-for-me', { method: 'POST', body }),

  updateDebt: (id: string, body: UpdateDebtBody) =>
    apiFetch<void>(`/debts/${id}`, { method: 'PUT', body }),

  deleteDebt: (id: string) => apiFetch<void>(`/debts/${id}`, { method: 'DELETE' }),

  repay: (id: string, body: RepayDebtBody) =>
    apiFetch<void>(`/debts/${id}/repayments`, { method: 'POST', body }),

  deleteRepayment: (id: string, repaymentId: string) =>
    apiFetch<void>(`/debts/${id}/repayments/${repaymentId}`, { method: 'DELETE' }),
};

import { createContext, use } from 'react';

import type { Debt } from '@/features/debt/debt.hooks';
import type { ScheduledPayment } from '@/features/scheduled-payment/scheduled-payment.hooks';
import type { EditableTransaction } from '@/features/transaction/transaction.hooks';

export type AppActions = {
  addTransaction: (date?: string) => void;
  editTransaction: (transaction: EditableTransaction) => void;
  deleteTransaction: (transaction: EditableTransaction) => void;
  openDay: (date: string) => void;
  openSearch: (query?: string) => void;
  pay: (payment: ScheduledPayment) => void;
  repay: (debt: Debt) => void;
};

export const AppActionsContext = createContext<AppActions | null>(null);

export function useAppActions() {
  const actions = use(AppActionsContext);
  if (!actions) throw new Error('useAppActions needs the app shell');
  return actions;
}

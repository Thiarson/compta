import { createFileRoute } from '@tanstack/react-router';

import { toMonth } from '@/features/transaction/transaction.search';
import { BudgetPage } from '@/pages/Budget';

export const Route = createFileRoute('/_authenticated/budget')({
  validateSearch: ({ month }): { month?: string } => ({ month: toMonth(month) }),
  component: BudgetPage,
});

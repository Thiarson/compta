import { createFileRoute } from '@tanstack/react-router';

import { toMonth } from '@/features/transaction/transaction.search';
import { EditBudgetPage } from '@/pages/EditBudget';

export const Route = createFileRoute('/_authenticated/budget_/edit')({
  validateSearch: ({ month }): { month?: string } => ({ month: toMonth(month) }),
  component: EditBudgetPage,
});

import { createFileRoute } from '@tanstack/react-router';

import { BudgetPage } from '@/pages/Budget';

export const Route = createFileRoute('/_authenticated/budget')({
  component: BudgetPage,
});

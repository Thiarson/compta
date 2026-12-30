import { createFileRoute } from '@tanstack/react-router';

import { BillsPage } from '@/pages/Bills';

export const Route = createFileRoute('/_authenticated/bills')({
  component: BillsPage,
});

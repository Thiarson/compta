import { createFileRoute } from '@tanstack/react-router';

import { toMonth } from '@/features/transaction/transaction.search';
import { ReportsPage } from '@/pages/Reports';

// Nothing is said of the period when it is a month.
type ReportSearch = { period?: 'year' | 'all'; month?: string };

export const Route = createFileRoute('/_authenticated/reports')({
  validateSearch: ({ period, month }): ReportSearch => ({
    period: period === 'year' || period === 'all' ? period : undefined,
    month: toMonth(month),
  }),
  component: ReportsPage,
});

import { createFileRoute } from '@tanstack/react-router';

import { validateTransactionSearch } from '@/features/transaction/transaction.search';
import { TransactionsPage } from '@/pages/Transactions';

export const Route = createFileRoute('/_authenticated/transactions')({
  validateSearch: validateTransactionSearch,
  component: TransactionsPage,
});

import { useTransactionFields } from '@/features/transaction/hooks/use-transaction-fields';
import { useUpdateTransaction, type Transaction } from '@/features/transaction/transaction.hooks';

import type { Category } from '@/features/category/category.hooks';
import type { SubmitEvent } from 'react';

export function useUpdateTransactionForm({
  transaction,
  onOpenChange,
  categories,
}: {
  transaction: Transaction | null;
  onOpenChange: (open: boolean) => void;
  categories: Category[];
}) {
  const { fields, hasErrors, validate } = useTransactionFields(categories, transaction);
  const { mutate, error, isPending } = useUpdateTransaction();

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = validate();
    if (!transaction || !values) return;

    const { id, accountId, date } = transaction;
    mutate({ id, body: { accountId, date, ...values } }, { onSuccess: () => onOpenChange(false) });
  }

  return { fields, isSubmitDisabled: isPending || hasErrors, isPending, error, handleSubmit };
}

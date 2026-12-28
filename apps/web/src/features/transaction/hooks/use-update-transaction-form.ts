import { useTransactionFields } from '@/features/transaction/hooks/use-transaction-fields';
import {
  useUpdateTransaction,
  type EditableTransaction,
} from '@/features/transaction/transaction.hooks';

import type { Account } from '@/features/account/account.hooks';
import type { Activity } from '@/features/activity/activity.hooks';
import type { Category } from '@/features/category/category.hooks';
import type { SubmitEvent } from 'react';

export function useUpdateTransactionForm({
  transaction,
  onOpenChange,
  accounts,
  categories,
  activities,
}: {
  transaction: EditableTransaction | null;
  onOpenChange: (open: boolean) => void;
  accounts: Account[];
  categories: Category[];
  activities: Activity[];
}) {
  const { fields, hasErrors, validate } = useTransactionFields({
    accounts,
    defaultAccountId: transaction?.accountId ?? '',
    defaultDate: transaction?.date ?? '',
    categories,
    activities,
    transaction,
  });
  const { mutate, error, isPending } = useUpdateTransaction();

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = validate();
    if (!transaction || !values) return;

    const { id, accountId } = transaction;
    mutate({ id, body: { accountId, ...values } }, { onSuccess: () => onOpenChange(false) });
  }

  return { fields, isSubmitDisabled: isPending || hasErrors, isPending, error, handleSubmit };
}

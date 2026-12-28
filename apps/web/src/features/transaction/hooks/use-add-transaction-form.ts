import { useState } from 'react';

import { useTransactionFields } from '@/features/transaction/hooks/use-transaction-fields';
import { toIsoDate } from '@/lib/utils';

import type { Account } from '@/features/account/account.hooks';
import type { Activity } from '@/features/activity/activity.hooks';
import type { Category } from '@/features/category/category.hooks';
import type { TransactionInput } from '@/features/transaction/transaction.hooks';
import type { SubmitEvent } from 'react';

export function useAddTransactionForm({
  open,
  onOpenChange,
  accounts,
  defaultAccountId,
  onSubmit,
  defaultDate,
  categories,
  activities,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  accounts: Account[];
  defaultAccountId: string;
  onSubmit: (input: TransactionInput) => void;
  defaultDate?: string;
  categories: Category[];
  activities: Activity[];
}) {
  const { fields, hasErrors, validate, reset } = useTransactionFields({
    accounts,
    defaultAccountId,
    categories,
    activities,
  });
  const [date, setDate] = useState(defaultDate ?? toIsoDate(new Date()));
  const [prevOpen, setPrevOpen] = useState(open);

  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) {
      reset();
      setDate(defaultDate ?? toIsoDate(new Date()));
    }
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = validate();
    if (!values) return;

    onSubmit({ accountId: defaultAccountId, date, ...values });
    onOpenChange(false);
  }

  return { fields, isSubmitDisabled: hasErrors, handleSubmit };
}

import { useState } from 'react';

import { useTransactionFields } from '@/features/transaction/hooks/use-transaction-fields';
import { toIsoDate } from '@/lib/utils';

import type { Category } from '@/features/category/category.hooks';
import type { AddTransactionBody } from '@compta/contracts';
import type { SubmitEvent } from 'react';

export function useAddTransactionForm({
  open,
  onOpenChange,
  defaultAccountId,
  onSubmit,
  defaultDate,
  categories,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultAccountId: string;
  onSubmit: (input: AddTransactionBody) => void;
  defaultDate?: string;
  categories: Category[];
}) {
  const { fields, hasErrors, validate, reset } = useTransactionFields(categories);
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

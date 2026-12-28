import { useState } from 'react';

import {
  useCreateCategory,
  useUpdateCategory,
  type Category,
} from '@/features/category/category.hooks';

import type { TransactionType } from '@compta/contracts';
import type { SubmitEvent } from 'react';

export function useCategoryForm({
  category,
  onOpenChange,
}: {
  category?: Category;
  onOpenChange: (open: boolean) => void;
}) {
  const create = useCreateCategory();
  const update = useUpdateCategory();
  const [name, setName] = useState(category?.name ?? '');
  const [type, setType] = useState<TransactionType>(category?.type ?? 'expense');
  const [touched, setTouched] = useState(false);

  const trimmed = name.trim();
  const isValid = trimmed.length >= 2;

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setTouched(true);
    if (!isValid) return;

    const close = { onSuccess: () => onOpenChange(false) };
    if (category) update.mutate({ id: category.id, body: { name: trimmed } }, close);
    else create.mutate({ name: trimmed, type }, close);
  }

  return {
    name,
    setName,
    type,
    setType,
    showNameError: touched && !isValid,
    handleSubmit,
    error: create.error ?? update.error,
    isPending: create.isPending || update.isPending,
  };
}

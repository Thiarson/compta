import { useState } from 'react';

import { useCreateAccount } from '@/features/account/account.hooks';

import type { SubmitEvent } from 'react';

export function useAddAccountForm({
  onOpenChange,
  onCreated,
}: {
  onOpenChange: (open: boolean) => void;
  onCreated: (accountId: string) => void;
}) {
  const { mutateAsync, error, isPending } = useCreateAccount();
  const [category, setCategory] = useState('');
  const [touched, setTouched] = useState(false);

  const trimmed = category.trim();
  const isValid = trimmed.length >= 2;

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setTouched(true);
    if (!isValid) return;

    try {
      const account = await mutateAsync({ category: trimmed });
      onCreated(account.id);
      onOpenChange(false);
    } catch {
      // surfaced via `error` below
    }
  }

  return {
    category,
    setCategory,
    showNameError: touched && !isValid,
    handleSubmit,
    error,
    isPending,
  };
}

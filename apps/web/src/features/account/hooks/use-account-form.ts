import { useState } from 'react';

import { useCreateAccount, useUpdateAccount, type Account } from '@/features/account/account.hooks';

import type { SubmitEvent } from 'react';

export function useAccountForm({
  account,
  onOpenChange,
  onCreated,
}: {
  account?: Account;
  onOpenChange: (open: boolean) => void;
  onCreated: (accountId: string) => void;
}) {
  const create = useCreateAccount();
  const update = useUpdateAccount();
  const [name, setName] = useState(account?.name ?? '');
  const [touched, setTouched] = useState(false);

  const trimmed = name.trim();
  const isValid = trimmed.length >= 2;

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setTouched(true);
    if (!isValid) return;

    const body = { name: trimmed };
    if (account) {
      update.mutate({ id: account.id, body }, { onSuccess: () => onOpenChange(false) });
      return;
    }
    create.mutate(body, {
      onSuccess: (created) => {
        onCreated(created.id);
        onOpenChange(false);
      },
    });
  }

  return {
    name,
    setName,
    showNameError: touched && !isValid,
    handleSubmit,
    error: create.error ?? update.error,
    isPending: create.isPending || update.isPending,
  };
}

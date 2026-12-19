import { useState } from 'react';

import { useDeleteAccount, type Account } from '@/features/account/account.hooks';

import type { KeyboardEvent } from 'react';

export function useDeleteAccountConfirmation({
  account,
  onOpenChange,
  onDeleted,
}: {
  account: Account | null;
  onOpenChange: (open: boolean) => void;
  onDeleted: (accountId: string) => void;
}) {
  const { mutateAsync, error, isPending } = useDeleteAccount();
  const [confirmText, setConfirmText] = useState('');

  const isConfirmed = account !== null && confirmText.trim() === account.category;

  async function handleConfirm() {
    if (!account || !isConfirmed) return;

    try {
      await mutateAsync(account.id);
      onDeleted(account.id);
      onOpenChange(false);
    } catch {
      // surfaced via `error` below
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    handleConfirm();
  }

  return {
    confirmText,
    setConfirmText,
    isConfirmed,
    handleConfirm,
    handleKeyDown,
    error,
    isPending,
  };
}

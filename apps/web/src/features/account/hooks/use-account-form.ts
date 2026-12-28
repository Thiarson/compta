import { useState } from 'react';
import { MAX_AMOUNT } from '@compta/contracts';

import { useCreateAccount, useUpdateAccount, type Account } from '@/features/account/account.hooks';
import { toIsoDate } from '@/lib/utils';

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
  const [openingAmount, setOpeningAmount] = useState(String(account?.openingBalance?.amount ?? ''));
  const [openingDate, setOpeningDate] = useState(
    account?.openingBalance?.date ?? toIsoDate(new Date()),
  );
  const [touched, setTouched] = useState(false);

  const trimmed = name.trim();
  const isNameValid = trimmed.length >= 2;
  const parsedAmount = Number(openingAmount);
  const isAmountValid = Number.isInteger(parsedAmount) && Math.abs(parsedAmount) <= MAX_AMOUNT;
  const hasOpeningBalance = parsedAmount !== 0;
  const isDateValid = !hasOpeningBalance || openingDate !== '';

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setTouched(true);
    if (!isNameValid || !isAmountValid || !isDateValid) return;

    const openingBalance = hasOpeningBalance ? { amount: parsedAmount, date: openingDate } : null;
    const body = { name: trimmed, openingBalance };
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
    showNameError: touched && !isNameValid,
    openingAmount,
    setOpeningAmount,
    showAmountError: touched && !isAmountValid,
    hasOpeningBalance,
    openingDate,
    setOpeningDate,
    showDateError: touched && !isDateValid,
    handleSubmit,
    error: create.error ?? update.error,
    isPending: create.isPending || update.isPending,
  };
}

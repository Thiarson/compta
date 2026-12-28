import { useState } from 'react';

import { useRepayDebt, type Debt } from '@/features/debt/debt.hooks';
import { remainingOf } from '@/features/debt/debt.utils';
import { parseAmount, toIsoDate } from '@/lib/utils';

import type { SubmitEvent } from 'react';
import type { Account } from '@/features/account/account.hooks';

export function useRepayForm({
  debt,
  accounts,
  onOpenChange,
}: {
  debt: Debt;
  accounts: Account[];
  onOpenChange: (open: boolean) => void;
}) {
  const { mutate, error, isPending } = useRepayDebt();
  const [amount, setAmount] = useState(String(remainingOf(debt)));
  const [interest, setInterest] = useState('');
  const [accountId, setAccountId] = useState<string | null>(accounts[0]?.id ?? null);
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [activityId, setActivityId] = useState(debt.activityId);
  const [date, setDate] = useState(toIsoDate(new Date()));
  const [touched, setTouched] = useState(false);

  const parsedAmount = parseAmount(amount);
  const parsedInterest = parseAmount(interest) ?? 0;

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setTouched(true);
    if (parsedAmount === null || accountId === null || date === '') return;

    const body = {
      accountId,
      categoryId,
      activityId,
      amount: parsedAmount,
      interest: parsedInterest,
      date,
    };
    mutate({ id: debt.id, body }, { onSuccess: () => onOpenChange(false) });
  }

  return {
    amount,
    setAmount,
    interest,
    setInterest,
    hasInterest: parsedInterest > 0,
    accountId,
    setAccountId,
    categoryId,
    setCategoryId,
    activityId,
    setActivityId,
    date,
    setDate,
    showAmountError: touched && parsedAmount === null,
    handleSubmit,
    error,
    isPending,
  };
}

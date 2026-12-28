import { useState } from 'react';

import { useCreateDebt } from '@/features/debt/debt.hooks';
import { useDebtDetails } from '@/features/debt/hooks/use-debt-details';
import { parseAmount, toIsoDate } from '@/lib/utils';

import type { DebtKind } from '@compta/contracts';
import type { SubmitEvent } from 'react';
import type { Account } from '@/features/account/account.hooks';

export function useAddDebtForm({
  accounts,
  onOpenChange,
}: {
  accounts: Account[];
  onOpenChange: (open: boolean) => void;
}) {
  const { mutate, error, isPending } = useCreateDebt();
  const details = useDebtDetails();
  const [kind, setKind] = useState<DebtKind>('lent');
  const [amount, setAmount] = useState('');
  const [movesMoney, setMovesMoney] = useState(true);
  const [accountId, setAccountId] = useState<string | null>(accounts[0]?.id ?? null);
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [activityId, setActivityId] = useState<string | null>(null);
  const [date, setDate] = useState(toIsoDate(new Date()));
  const [touched, setTouched] = useState(false);

  const parsedAmount = parseAmount(amount);

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setTouched(true);
    const validDetails = details.validate();
    if (!validDetails || parsedAmount === null || date === '') return;

    const body = { ...validDetails, amount: parsedAmount, date, activityId };
    const close = { onSuccess: () => onOpenChange(false) };
    if (kind === 'paid_for_me') mutate({ ...body, kind, categoryId }, close);
    else if (!movesMoney) mutate({ ...body, kind, accountId: null }, close);
    else if (accountId !== null) mutate({ ...body, kind, accountId }, close);
  }

  return {
    details: details.fields,
    kind,
    setKind,
    amount,
    setAmount,
    movesMoney,
    setMovesMoney,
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

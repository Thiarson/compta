import { useState } from 'react';

import { usePayScheduledPayment } from '@/features/scheduled-payment/scheduled-payment.hooks';
import { parseAmount, toIsoDate } from '@/lib/utils';

import type { Account } from '@/features/account/account.hooks';
import type { ScheduledPayment } from '@/features/scheduled-payment/scheduled-payment.hooks';
import type { SubmitEvent } from 'react';

export function usePayForm({
  payment,
  accounts,
  onOpenChange,
}: {
  payment: ScheduledPayment;
  accounts: Account[];
  onOpenChange: (open: boolean) => void;
}) {
  const { mutate, error, isPending } = usePayScheduledPayment();
  const [amount, setAmount] = useState(String(payment.amount));
  const [accountId, setAccountId] = useState<string | null>(accounts[0]?.id ?? null);
  const [date, setDate] = useState(toIsoDate(new Date()));
  const [touched, setTouched] = useState(false);

  const parsedAmount = parseAmount(amount);

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setTouched(true);
    if (parsedAmount === null || accountId === null || date === '') return;

    mutate(
      {
        id: payment.id,
        body: { accountId, amount: parsedAmount, date, dueDate: payment.dueDate },
      },
      { onSuccess: () => onOpenChange(false) },
    );
  }

  return {
    amount,
    setAmount,
    accountId,
    setAccountId,
    date,
    setDate,
    showAmountError: touched && parsedAmount === null,
    handleSubmit,
    error,
    isPending,
  };
}

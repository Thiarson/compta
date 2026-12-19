import { useState } from 'react';

import { toIsoDate } from '@/lib/utils';

import type { TransactionType } from '@/features/transaction/transaction.hooks';
import type { AddTransactionBody } from '@compta/contracts';
import type { SubmitEvent } from 'react';

export function useAddTransactionForm({
  open,
  onOpenChange,
  defaultAccountId,
  onSubmit,
  defaultDate,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultAccountId: string;
  onSubmit: (input: AddTransactionBody) => void;
  defaultDate?: string;
}) {
  const [type, setType] = useState<TransactionType>('expense');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(defaultDate ?? toIsoDate(new Date()));
  const [touched, setTouched] = useState(false);
  const [prevOpen, setPrevOpen] = useState(open);

  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) {
      // each opening starts a fresh transaction
      setType('expense');
      setAmount('');
      setDescription('');
      setTouched(false);
      setDate(defaultDate ?? toIsoDate(new Date()));
    }
  }

  const parsedAmount = Number(amount);
  const isAmountValid = amount.trim() !== '' && Number.isFinite(parsedAmount) && parsedAmount > 0;
  const isValid = isAmountValid && date !== '';

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setTouched(true);
    if (!isValid) return;

    onSubmit({
      accountId: defaultAccountId,
      type,
      amount: Math.round(parsedAmount),
      description: description.trim() || (type === 'income' ? 'Income' : 'Expense'),
      date,
    });
    onOpenChange(false);
  }

  return {
    type,
    setType,
    amount,
    setAmount,
    description,
    setDescription,
    showAmountError: touched && !isAmountValid,
    isSubmitDisabled: touched && !isValid,
    handleSubmit,
  };
}

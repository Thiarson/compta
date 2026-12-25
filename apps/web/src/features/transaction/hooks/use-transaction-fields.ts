import { useState } from 'react';
import { m } from '@/paraglide/messages';

import type { Transaction, TransactionType } from '@/features/transaction/transaction.hooks';

export function useTransactionFields(transaction?: Transaction | null) {
  const [type, setType] = useState<TransactionType>(transaction?.type ?? 'expense');
  const [amount, setAmount] = useState(transaction ? String(transaction.amount) : '');
  const [description, setDescription] = useState(transaction?.description ?? '');
  const [touched, setTouched] = useState(false);

  const parsedAmount = Number(amount);
  const isAmountValid = amount.trim() !== '' && Number.isFinite(parsedAmount) && parsedAmount > 0;
  const trimmedDescription = description.trim();
  const isDescriptionValid = trimmedDescription.length !== 1;
  const isValid = isAmountValid && isDescriptionValid;

  function reset() {
    setType('expense');
    setAmount('');
    setDescription('');
    setTouched(false);
  }

  function validate() {
    setTouched(true);
    if (!isValid) return null;

    return {
      type,
      amount: Math.round(parsedAmount),
      description: trimmedDescription || (type === 'income' ? m.income() : m.expense()),
    };
  }

  return {
    fields: {
      type,
      setType,
      amount,
      setAmount,
      description,
      setDescription,
      showAmountError: touched && !isAmountValid,
      showDescriptionError: touched && !isDescriptionValid,
    },
    hasErrors: touched && !isValid,
    validate,
    reset,
  };
}

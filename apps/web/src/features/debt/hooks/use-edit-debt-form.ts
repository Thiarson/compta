import { useState } from 'react';

import { useUpdateDebt, type Debt } from '@/features/debt/debt.hooks';
import { useDebtDetails } from '@/features/debt/hooks/use-debt-details';
import { parseAmount } from '@/lib/utils';

import type { SubmitEvent } from 'react';

export function useEditDebtForm({
  debt,
  onOpenChange,
}: {
  debt: Debt;
  onOpenChange: (open: boolean) => void;
}) {
  const { mutate, error, isPending } = useUpdateDebt();
  const { fields, validate } = useDebtDetails(debt);
  const [amount, setAmount] = useState(String(debt.amount));
  const parsedAmount = parseAmount(amount);

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const details = validate();
    if (!details || parsedAmount === null) return;

    const body = { ...details, amount: parsedAmount };
    mutate({ id: debt.id, body }, { onSuccess: () => onOpenChange(false) });
  }

  return {
    fields,
    amount,
    setAmount,
    showAmountError: parsedAmount === null,
    handleSubmit,
    error,
    isPending,
  };
}

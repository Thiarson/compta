import { useState } from 'react';

import {
  useCreateScheduledPayment,
  useUpdateScheduledPayment,
  type ScheduledPayment,
} from '@/features/scheduled-payment/scheduled-payment.hooks';
import { parseAmount } from '@/lib/utils';

import type { Repeat } from '@compta/contracts';
import type { SubmitEvent } from 'react';

export function useScheduledPaymentForm({
  payment,
  defaultDate,
  onOpenChange,
}: {
  payment?: ScheduledPayment;
  defaultDate: string;
  onOpenChange: (open: boolean) => void;
}) {
  const create = useCreateScheduledPayment();
  const update = useUpdateScheduledPayment();
  const [name, setName] = useState(payment?.name ?? '');
  const [amount, setAmount] = useState(payment ? String(payment.amount) : '');
  const [isApproximate, setIsApproximate] = useState(payment?.isApproximate ?? false);
  const [repeat, setRepeat] = useState<Repeat>(payment?.repeat ?? 'monthly');
  const [dueDate, setDueDate] = useState(payment?.dueDate ?? defaultDate);
  const [categoryId, setCategoryId] = useState(payment?.categoryId ?? null);
  const [activityId, setActivityId] = useState(payment?.activityId ?? null);
  const [touched, setTouched] = useState(false);

  const trimmedName = name.trim();
  const parsedAmount = parseAmount(amount);
  const isNameValid = trimmedName.length >= 2;
  const isDueDateValid = dueDate !== '';

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setTouched(true);
    if (!isNameValid || parsedAmount === null || !isDueDateValid) return;

    const body = {
      name: trimmedName,
      amount: parsedAmount,
      isApproximate,
      repeat,
      dueDate,
      categoryId,
      activityId,
    };
    const close = { onSuccess: () => onOpenChange(false) };
    if (payment) update.mutate({ id: payment.id, body }, close);
    else create.mutate(body, close);
  }

  return {
    name,
    setName,
    amount,
    setAmount,
    isApproximate,
    setIsApproximate,
    repeat,
    setRepeat,
    dueDate,
    setDueDate,
    categoryId,
    setCategoryId,
    activityId,
    setActivityId,
    showNameError: touched && !isNameValid,
    showAmountError: touched && parsedAmount === null,
    showDueDateError: touched && !isDueDateValid,
    handleSubmit,
    error: create.error ?? update.error,
    isPending: create.isPending || update.isPending,
  };
}

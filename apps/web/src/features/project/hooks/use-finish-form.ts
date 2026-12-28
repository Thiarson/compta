import { useState } from 'react';

import { useFinishProject, type Project } from '@/features/project/project.hooks';
import { savedOf } from '@/features/project/project.utils';
import { parseAmount, toIsoDate } from '@/lib/utils';

import type { Account } from '@/features/account/account.hooks';
import type { SubmitEvent } from 'react';

export function useFinishForm({
  project,
  accounts,
  onOpenChange,
}: {
  project: Project;
  accounts: Account[];
  onOpenChange: (open: boolean) => void;
}) {
  const { mutate, error, isPending } = useFinishProject();
  const [recordsPurchase, setRecordsPurchase] = useState(true);
  const [amount, setAmount] = useState(String(savedOf(project) || project.amount));
  const [accountId, setAccountId] = useState<string | null>(accounts[0]?.id ?? null);
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [date, setDate] = useState(toIsoDate(new Date()));
  const [touched, setTouched] = useState(false);

  const parsedAmount = parseAmount(amount);

  function purchase() {
    if (!recordsPurchase) return null;
    if (parsedAmount === null || accountId === null) return undefined;
    return { accountId, categoryId, amount: parsedAmount };
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setTouched(true);
    const expense = purchase();
    if (expense === undefined || date === '') return;

    mutate(
      { id: project.id, body: { date, purchase: expense } },
      { onSuccess: () => onOpenChange(false) },
    );
  }

  return {
    recordsPurchase,
    setRecordsPurchase,
    amount,
    setAmount,
    accountId,
    setAccountId,
    categoryId,
    setCategoryId,
    date,
    setDate,
    showAmountError: touched && parsedAmount === null,
    handleSubmit,
    error,
    isPending,
  };
}

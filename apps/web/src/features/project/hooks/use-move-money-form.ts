import { useState } from 'react';

import { useMoveProjectMoney, type Project } from '@/features/project/project.hooks';
import { leftThisMonth } from '@/features/project/project.utils';
import { parseAmount, toIsoDate } from '@/lib/utils';

import type { ProjectMoveType } from '@compta/contracts';
import type { SubmitEvent } from 'react';

export function useMoveMoneyForm({
  project,
  onOpenChange,
}: {
  project: Project;
  onOpenChange: (open: boolean) => void;
}) {
  const { mutate, error, isPending } = useMoveProjectMoney();
  const [type, setType] = useState<ProjectMoveType>('add');
  // what is still missing this month, ready to confirm
  const [amount, setAmount] = useState(() =>
    project.kind === 'monthly' ? String(leftThisMonth(project, new Date()) || '') : '',
  );
  const [date, setDate] = useState(toIsoDate(new Date()));
  const [touched, setTouched] = useState(false);

  const parsedAmount = parseAmount(amount);

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setTouched(true);
    if (parsedAmount === null || date === '') return;

    mutate(
      { id: project.id, body: { type, amount: parsedAmount, date } },
      { onSuccess: () => onOpenChange(false) },
    );
  }

  return {
    type,
    setType,
    amount,
    setAmount,
    date,
    setDate,
    showAmountError: touched && parsedAmount === null,
    handleSubmit,
    error,
    isPending,
  };
}

import { useState } from 'react';

import { useCreateProject, useUpdateProject, type Project } from '@/features/project/project.hooks';
import { parseAmount } from '@/lib/utils';

import type { ProjectKind } from '@compta/contracts';
import type { SubmitEvent } from 'react';

export function useProjectForm({
  project,
  onOpenChange,
}: {
  project?: Project;
  onOpenChange: (open: boolean) => void;
}) {
  const create = useCreateProject();
  const update = useUpdateProject();
  const [name, setName] = useState(project?.name ?? '');
  const [kind, setKind] = useState<ProjectKind>(project?.kind ?? 'target');
  const [amount, setAmount] = useState(String(project?.amount ?? ''));
  const [targetDate, setTargetDate] = useState(project?.targetDate ?? '');
  const [touched, setTouched] = useState(false);

  const trimmedName = name.trim();
  const isNameValid = trimmedName.length >= 2;
  const parsedAmount = parseAmount(amount);

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setTouched(true);
    if (!isNameValid || parsedAmount === null) return;

    const body = {
      name: trimmedName,
      kind,
      amount: parsedAmount,
      targetDate: kind === 'target' && targetDate ? targetDate : null,
    };
    const close = { onSuccess: () => onOpenChange(false) };
    if (project) update.mutate({ id: project.id, body }, close);
    else create.mutate(body, close);
  }

  return {
    name,
    setName,
    kind,
    setKind,
    amount,
    setAmount,
    targetDate,
    setTargetDate,
    showNameError: touched && !isNameValid,
    showAmountError: touched && parsedAmount === null,
    handleSubmit,
    error: create.error ?? update.error,
    isPending: create.isPending || update.isPending,
  };
}

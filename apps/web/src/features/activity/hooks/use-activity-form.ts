import { useState } from 'react';

import {
  useCreateActivity,
  useUpdateActivity,
  type Activity,
} from '@/features/activity/activity.hooks';

import type { SubmitEvent } from 'react';

export function useActivityForm({
  activity,
  onOpenChange,
}: {
  activity?: Activity;
  onOpenChange: (open: boolean) => void;
}) {
  const create = useCreateActivity();
  const update = useUpdateActivity();
  const [name, setName] = useState(activity?.name ?? '');
  const [parentId, setParentId] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);

  const trimmed = name.trim();
  const isValid = trimmed.length >= 2;

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setTouched(true);
    if (!isValid) return;

    const close = { onSuccess: () => onOpenChange(false) };
    if (activity) update.mutate({ id: activity.id, body: { name: trimmed } }, close);
    else create.mutate({ name: trimmed, parentId }, close);
  }

  return {
    name,
    setName,
    parentId,
    setParentId,
    showNameError: touched && !isValid,
    handleSubmit,
    error: create.error ?? update.error,
    isPending: create.isPending || update.isPending,
  };
}

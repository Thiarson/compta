import { useState } from 'react';

import { useLogin } from '@/features/auth/auth.hooks';
import { toastFormError } from '@/lib/api-error';

import type { SubmitEvent } from 'react';

export function useLoginForm(onSuccess?: () => void) {
  const { mutate, error, isPending } = useLogin();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    mutate({ email, password }, { onSuccess, onError: toastFormError });
  }

  return { email, setEmail, password, setPassword, handleSubmit, error, isPending };
}

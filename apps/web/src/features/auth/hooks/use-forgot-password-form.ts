import { useState } from 'react';

import { useForgotPassword } from '@/features/auth/auth.hooks';
import { toastFormError } from '@/lib/api-error';

import type { SubmitEvent } from 'react';

export function useForgotPasswordForm() {
  const { mutate, reset, error, isPending, isSuccess } = useForgotPassword();
  const [email, setEmail] = useState('');

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    mutate({ email }, { onError: toastFormError });
  }

  return { email, setEmail, handleSubmit, reset, error, isPending, isSuccess };
}

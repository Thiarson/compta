import { useState } from 'react';

import { useRegister } from '@/features/auth/auth.hooks';
import { toastFormError } from '@/lib/api-error';

import type { SubmitEvent } from 'react';

export function useSignupForm(onSuccess?: () => void) {
  const { mutate, error, isPending } = useRegister();
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const passwordsMatch = password === confirmPassword;
  const showMismatch = confirmPassword.length > 0 && !passwordsMatch;

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!passwordsMatch) return;
    mutate({ username, email, password }, { onSuccess, onError: toastFormError });
  }

  return {
    username,
    setUsername,
    email,
    setEmail,
    password,
    setPassword,
    confirmPassword,
    setConfirmPassword,
    passwordsMatch,
    showMismatch,
    handleSubmit,
    error,
    isPending,
  };
}

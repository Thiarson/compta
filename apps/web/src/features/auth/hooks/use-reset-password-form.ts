import { useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { toast } from 'sonner';

import { useResetPassword } from '@/features/auth/auth.hooks';
import { toastFormError } from '@/lib/api-error';

import type { SubmitEvent } from 'react';

export function useResetPasswordForm(token: string) {
  const navigate = useNavigate();
  const { mutate, error, isPending } = useResetPassword();
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const passwordsMatch = newPassword === confirmPassword;
  const showMismatch = confirmPassword.length > 0 && !passwordsMatch;

  function handleReset() {
    toast.success('Password reset. Please log in with your new password.');
    navigate({ to: '/login' });
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!passwordsMatch) return;
    mutate(
      { passwordResetToken: token, newPassword },
      { onSuccess: handleReset, onError: toastFormError },
    );
  }

  return {
    newPassword,
    setNewPassword,
    confirmPassword,
    setConfirmPassword,
    passwordsMatch,
    showMismatch,
    handleSubmit,
    error,
    isPending,
  };
}

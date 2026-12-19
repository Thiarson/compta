import { useNavigate, useSearch } from '@tanstack/react-router';
import { toast } from 'sonner';

export function useSignupPage() {
  const navigate = useNavigate();
  const { redirect } = useSearch({ from: '/signup' });

  function handleSuccess() {
    toast.success('Account created — check your email to verify.');
    navigate({ to: '/verify-email', search: { redirect } });
  }

  return { redirect, handleSuccess };
}

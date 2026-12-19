import { useNavigate, useSearch } from '@tanstack/react-router';
import { toast } from 'sonner';

export function useLoginPage() {
  const navigate = useNavigate();
  const { redirect } = useSearch({ from: '/login' });

  function handleSuccess() {
    toast.success('Welcome back!');
    navigate({ to: redirect ?? '/' });
  }

  return { redirect, handleSuccess };
}

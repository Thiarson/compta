import { useNavigate, useSearch } from '@tanstack/react-router';
import { toast } from 'sonner';
import { m } from '@/paraglide/messages';

export function useLoginPage() {
  const navigate = useNavigate();
  const { redirect } = useSearch({ from: '/login' });

  function handleSuccess() {
    toast.success(m.login_success());
    navigate({ to: redirect ?? '/' });
  }

  return { redirect, handleSuccess };
}

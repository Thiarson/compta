import { useNavigate, useSearch } from '@tanstack/react-router';
import { toast } from 'sonner';
import { m } from '@/paraglide/messages';

export function useSignupPage() {
  const navigate = useNavigate();
  const { redirect } = useSearch({ from: '/signup' });

  function handleSuccess() {
    toast.success(m.signup_success());
    navigate({ to: '/verify-email', search: { redirect } });
  }

  return { redirect, handleSuccess };
}

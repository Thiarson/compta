import { toast } from 'sonner';

import { useResendVerification } from '@/features/auth/auth.hooks';
import { useCooldown } from '@/hooks/use-cooldown';
import { toastApiError } from '@/lib/api-error';
import { m } from '@/paraglide/messages';

const RESEND_COOLDOWN_SECONDS = 30;

export function useResendVerificationEmail() {
  const { mutate, isPending } = useResendVerification();
  const { secondsLeft, startCooldown } = useCooldown();

  function handleSent() {
    startCooldown(RESEND_COOLDOWN_SECONDS);
    toast.success(m.verify_resent());
  }

  function handleResend() {
    mutate(undefined, { onSuccess: handleSent, onError: toastApiError });
  }

  return { handleResend, isPending, secondsLeft };
}

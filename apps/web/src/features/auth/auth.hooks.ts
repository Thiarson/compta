import { useRouter } from '@tanstack/react-router';
import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { toast } from 'sonner';

import { authApi } from './auth.api';
import { authKeys } from './auth.keys';
import { sessionQueryOptions } from './auth.queries';
import { toastApiError } from '../../lib/api-error';
import { setAccessToken } from '../../lib/auth-token';
import { m } from '@/paraglide/messages';

import type { AuthResponse } from '@compta/contracts';

export function useSession() {
  return useQuery(sessionQueryOptions);
}

// Session is already cached by `_authenticated`'s beforeLoad, so this never suspends.
export function useAuthenticatedSession() {
  return useSuspenseQuery(sessionQueryOptions);
}

function useAuthSuccess() {
  const queryClient = useQueryClient();

  return function handleAuthSuccess(data: AuthResponse) {
    setAccessToken(data.accessToken);
    queryClient.setQueryData(authKeys.session(), data.user);
  };
}

export function useLogin() {
  const onAuthSuccess = useAuthSuccess();

  return useMutation({
    mutationFn: authApi.login,
    onSuccess: onAuthSuccess,
  });
}

export function useRegister() {
  const onAuthSuccess = useAuthSuccess();

  return useMutation({
    mutationFn: authApi.register,
    onSuccess: onAuthSuccess,
  });
}

export function useLogout() {
  const queryClient = useQueryClient();
  const router = useRouter();

  function handleLoggedOut() {
    setAccessToken(null);
    // Clear (not invalidate) the cache so the next user never sees this user's data.
    queryClient.clear();
    router.navigate({ to: '/login' });
    toast.success(m.signed_out());
  }

  return useMutation({
    mutationFn: authApi.logout,
    onSuccess: handleLoggedOut,
    onError: toastApiError,
  });
}

export function useResendVerification() {
  return useMutation({ mutationFn: authApi.resendVerification });
}

export function useForgotPassword() {
  return useMutation({ mutationFn: authApi.forgotPassword });
}

export function useVerifyPasswordReset() {
  return useMutation({ mutationFn: authApi.verifyPasswordReset });
}

export function useResetPassword() {
  return useMutation({ mutationFn: authApi.resetPassword });
}

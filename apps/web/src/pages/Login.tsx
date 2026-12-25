import { CenteredPage } from '@/components/layout/centered-page';
import { LoginForm } from '@/features/auth/components/login-form';
import { useLoginPage } from '@/features/auth/hooks/use-login-page';
import { LanguageSwitcher } from '@/components/layout/language-switcher';

export function LoginPage() {
  const { redirect, handleSuccess } = useLoginPage();

  return (
    <CenteredPage>
      <LoginForm redirect={redirect} onSuccess={handleSuccess} />
      <LanguageSwitcher />
    </CenteredPage>
  );
}

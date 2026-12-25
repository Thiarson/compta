import { CenteredPage } from '@/components/layout/centered-page';
import { SignupForm } from '@/features/auth/components/signup-form';
import { useSignupPage } from '@/features/auth/hooks/use-signup-page';
import { LanguageSwitcher } from '@/components/layout/language-switcher';

export function SignupPage() {
  const { redirect, handleSuccess } = useSignupPage();

  return (
    <CenteredPage>
      <SignupForm redirect={redirect} onSuccess={handleSuccess} />
      <LanguageSwitcher />
    </CenteredPage>
  );
}

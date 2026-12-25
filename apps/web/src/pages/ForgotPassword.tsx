import { CenteredPage } from '@/components/layout/centered-page';
import { ForgotPasswordForm } from '@/features/auth/components/forgot-password-form';
import { LanguageSwitcher } from '@/components/layout/language-switcher';

export function ForgotPasswordPage() {
  return (
    <CenteredPage>
      <ForgotPasswordForm />
      <LanguageSwitcher />
    </CenteredPage>
  );
}

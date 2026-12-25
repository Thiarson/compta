import { CenteredPage } from '@/components/layout/centered-page';
import { ResetPassword } from '@/features/auth/components/reset-password';
import { LanguageSwitcher } from '@/components/layout/language-switcher';

export function ResetPasswordPage() {
  return (
    <CenteredPage>
      <ResetPassword />
      <LanguageSwitcher />
    </CenteredPage>
  );
}

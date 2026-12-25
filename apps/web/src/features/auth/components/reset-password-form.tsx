import { cn } from '@/lib/utils';
import { getFieldErrors } from '@/lib/api-error';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field';
import { useResetPasswordForm } from '@/features/auth/hooks/use-reset-password-form';
import { m } from '@/paraglide/messages';

export function ResetPasswordForm({
  token,
  className,
  ...props
}: React.ComponentProps<'div'> & { token: string }) {
  const {
    newPassword,
    setNewPassword,
    confirmPassword,
    setConfirmPassword,
    passwordsMatch,
    showMismatch,
    handleSubmit,
    error,
    isPending,
  } = useResetPasswordForm(token);

  return (
    <div className={cn('flex flex-col gap-6', className)} {...props}>
      <Card>
        <CardHeader>
          <CardTitle level={1}>{m.reset_title()}</CardTitle>
          <CardDescription>{m.reset_description()}</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit}>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="new-password">{m.reset_new_password()}</FieldLabel>
                <Input
                  id="new-password"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                />
                <FieldError errors={getFieldErrors(error, 'newPassword')} />
              </Field>
              <Field>
                <FieldLabel htmlFor="confirm-password">{m.reset_confirm_password()}</FieldLabel>
                <Input
                  id="confirm-password"
                  type="password"
                  autoComplete="new-password"
                  required
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  aria-invalid={showMismatch}
                />
                {showMismatch && <FieldError>{m.passwords_mismatch()}</FieldError>}
              </Field>
              <Field>
                <Button type="submit" disabled={isPending || !passwordsMatch}>
                  {isPending ? m.reset_pending() : m.reset_submit()}
                </Button>
              </Field>
            </FieldGroup>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

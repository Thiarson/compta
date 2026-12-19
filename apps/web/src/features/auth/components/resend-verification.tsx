import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldGroup } from '@/components/ui/field';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useLogout, useSession } from '@/features/auth/auth.hooks';
import { useResendVerificationEmail } from '@/features/auth/hooks/use-resend-verification-email';

export function ResendVerification({
  notice,
  className,
  ...props
}: React.ComponentProps<'div'> & { notice?: string }) {
  const logout = useLogout();
  const { data: user } = useSession();
  const { handleResend, isPending, secondsLeft } = useResendVerificationEmail();

  return (
    <div className={cn('flex flex-col gap-6', className)} {...props}>
      <Card>
        <CardHeader>
          <CardTitle level={1}>Verify your email</CardTitle>
          <CardDescription>
            We sent a verification link to{' '}
            <span className="font-medium text-foreground">{user?.email}</span>. Click the link to
            activate your account.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <FieldGroup>
            {notice && <FieldError>{notice}</FieldError>}
            <Field>
              <Button type="button" disabled={isPending || secondsLeft > 0} onClick={handleResend}>
                {isPending
                  ? 'Sending...'
                  : secondsLeft > 0
                    ? `Resend email (${secondsLeft}s)`
                    : 'Resend email'}
              </Button>
              <Button
                type="button"
                variant="ghost"
                disabled={logout.isPending}
                onClick={() => logout.mutate()}
              >
                Sign out
              </Button>
            </Field>
          </FieldGroup>
        </CardContent>
      </Card>
    </div>
  );
}

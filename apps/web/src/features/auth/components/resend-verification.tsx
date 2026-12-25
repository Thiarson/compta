import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldGroup } from '@/components/ui/field';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useLogout, useSession } from '@/features/auth/auth.hooks';
import { useResendVerificationEmail } from '@/features/auth/hooks/use-resend-verification-email';
import { ParaglideMessage } from '@inlang/paraglide-js-react';
import { Strong } from '@/components/strong';
import { m } from '@/paraglide/messages';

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
          <CardTitle level={1}>{m.verify_title()}</CardTitle>
          <CardDescription>
            <ParaglideMessage
              message={m.verify_description}
              inputs={{ email: user?.email ?? '' }}
              markup={{ strong: Strong }}
            />
          </CardDescription>
        </CardHeader>
        <CardContent>
          <FieldGroup>
            {notice && <FieldError>{notice}</FieldError>}
            <Field>
              <Button type="button" disabled={isPending || secondsLeft > 0} onClick={handleResend}>
                {isPending
                  ? m.sending()
                  : secondsLeft > 0
                    ? m.verify_resend_wait({ seconds: secondsLeft })
                    : m.verify_resend()}
              </Button>
              <Button
                type="button"
                variant="ghost"
                disabled={logout.isPending}
                onClick={() => logout.mutate()}
              >
                {m.sign_out()}
              </Button>
            </Field>
          </FieldGroup>
        </CardContent>
      </Card>
    </div>
  );
}

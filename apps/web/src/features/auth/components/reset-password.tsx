import { Link, getRouteApi } from '@tanstack/react-router';

import { cn } from '@/lib/utils';
import { AuthPending } from '@/features/auth/components/auth-pending';
import { ResetPasswordForm } from '@/features/auth/components/reset-password-form';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { FieldDescription } from '@/components/ui/field';
import { ParaglideMessage } from '@inlang/paraglide-js-react';
import { m } from '@/paraglide/messages';

const routeApi = getRouteApi('/reset-password');

export function ResetPassword({ className, ...props }: React.ComponentProps<'div'>) {
  const result = routeApi.useLoaderData();

  if (result.status === 'invalid') {
    return (
      <div className={cn('flex flex-col gap-6', className)} {...props}>
        <Card>
          <CardHeader>
            <CardTitle level={1}>{m.reset_expired_title()}</CardTitle>
            <CardDescription>{result.message}</CardDescription>
          </CardHeader>
          <CardContent>
            <FieldDescription>
              <ParaglideMessage
                message={m.reset_expired_request}
                markup={{
                  link: ({ children }) => <Link to="/forgot-password">{children}</Link>,
                }}
              />
            </FieldDescription>
          </CardContent>
        </Card>
      </div>
    );
  }

  return <ResetPasswordForm token={result.token} className={className} {...props} />;
}

export function VerifyingResetToken(props: React.ComponentProps<'div'>) {
  return <AuthPending title={m.reset_verifying()} {...props} />;
}

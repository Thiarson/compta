import { Link, getRouteApi } from '@tanstack/react-router';

import { cn } from '@/lib/utils';
import { AuthPending } from '@/features/auth/components/auth-pending';
import { ResetPasswordForm } from '@/features/auth/components/reset-password-form';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { FieldDescription } from '@/components/ui/field';

const routeApi = getRouteApi('/reset-password');

export function ResetPassword({ className, ...props }: React.ComponentProps<'div'>) {
  const result = routeApi.useLoaderData();

  if (result.status === 'invalid') {
    return (
      <div className={cn('flex flex-col gap-6', className)} {...props}>
        <Card>
          <CardHeader>
            <CardTitle level={1}>Link expired</CardTitle>
            <CardDescription>{result.message}</CardDescription>
          </CardHeader>
          <CardContent>
            <FieldDescription>
              <Link to="/forgot-password">Request a new password reset link</Link>.
            </FieldDescription>
          </CardContent>
        </Card>
      </div>
    );
  }

  return <ResetPasswordForm token={result.token} className={className} {...props} />;
}

// Shown as the route's pendingComponent while the loader verifies the token.
export function VerifyingResetToken(props: React.ComponentProps<'div'>) {
  return <AuthPending title="Verifying link…" {...props} />;
}

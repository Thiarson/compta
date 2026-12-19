import { Link, getRouteApi, useNavigate, useSearch } from '@tanstack/react-router';

import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { AuthPending } from '@/features/auth/components/auth-pending';
import { ResendVerification } from '@/features/auth/components/resend-verification';
import { FieldDescription } from '@/components/ui/field';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

import type { VerifyEmailResult } from '@/routes/verify-email';

const routeApi = getRouteApi('/verify-email');

export function VerifyEmail({ className, ...props }: React.ComponentProps<'div'>) {
  const { redirect } = useSearch({ from: '/verify-email' });
  const result = routeApi.useLoaderData();

  if (result) {
    return (
      <VerifyEmailOutcome result={result} redirect={redirect} className={className} {...props} />
    );
  }

  return <ResendVerification className={className} {...props} />;
}

// Shown as the route's pendingComponent while the loader verifies the token.
export function VerifyingEmail(props: React.ComponentProps<'div'>) {
  return <AuthPending title="Verifying your email…" {...props} />;
}

function VerifyEmailOutcome({
  result,
  redirect,
  className,
  ...props
}: React.ComponentProps<'div'> & { result: VerifyEmailResult; redirect?: string }) {
  const navigate = useNavigate();

  if (result.status === 'success') {
    return (
      <div className={cn('flex flex-col gap-6', className)} {...props}>
        <Card>
          <CardHeader>
            <CardTitle level={1}>Email verified</CardTitle>
            <CardDescription>Your account is now active.</CardDescription>
          </CardHeader>
          <CardContent>
            {result.sessionUser ? (
              <Button onClick={() => navigate({ to: redirect ?? '/' })}>
                Continue to dashboard
              </Button>
            ) : (
              <Button onClick={() => navigate({ to: '/login', search: { redirect } })}>
                Continue to login
              </Button>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  if (result.sessionUser) {
    return <ResendVerification notice={result.message} className={className} {...props} />;
  }

  return (
    <div className={cn('flex flex-col gap-6', className)} {...props}>
      <Card>
        <CardHeader>
          <CardTitle level={1}>Verification failed</CardTitle>
          <CardDescription>{result.message}</CardDescription>
        </CardHeader>
        <CardContent>
          <FieldDescription>
            <Link to="/login">Log in</Link> to request a new verification link.
          </FieldDescription>
        </CardContent>
      </Card>
    </div>
  );
}

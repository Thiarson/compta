import { Link, getRouteApi, useNavigate, useSearch } from '@tanstack/react-router';

import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { AuthPending } from '@/features/auth/components/auth-pending';
import { ResendVerification } from '@/features/auth/components/resend-verification';
import { FieldDescription } from '@/components/ui/field';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ParaglideMessage } from '@inlang/paraglide-js-react';
import { m } from '@/paraglide/messages';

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

export function VerifyingEmail(props: React.ComponentProps<'div'>) {
  return <AuthPending title={m.verify_pending()} {...props} />;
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
            <CardTitle level={1}>{m.verify_success_title()}</CardTitle>
            <CardDescription>{m.verify_success_description()}</CardDescription>
          </CardHeader>
          <CardContent>
            {result.sessionUser ? (
              <Button onClick={() => navigate({ to: redirect ?? '/' })}>
                {m.verify_continue_dashboard()}
              </Button>
            ) : (
              <Button onClick={() => navigate({ to: '/login', search: { redirect } })}>
                {m.verify_continue_login()}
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
          <CardTitle level={1}>{m.verify_failed_title()}</CardTitle>
          <CardDescription>{result.message}</CardDescription>
        </CardHeader>
        <CardContent>
          <FieldDescription>
            <ParaglideMessage
              message={m.verify_failed_help}
              markup={{ link: ({ children }) => <Link to="/login">{children}</Link> }}
            />
          </FieldDescription>
        </CardContent>
      </Card>
    </div>
  );
}

import { Link } from '@tanstack/react-router';

import { cn } from '@/lib/utils';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { getFieldErrors } from '@/lib/api-error';
import { useForgotPasswordForm } from '@/features/auth/hooks/use-forgot-password-form';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field';

export function ForgotPasswordForm({ className, ...props }: React.ComponentProps<'div'>) {
  const { email, setEmail, handleSubmit, reset, error, isPending, isSuccess } =
    useForgotPasswordForm();

  if (isSuccess) {
    return (
      <div className={cn('flex flex-col gap-6', className)} {...props}>
        <Card>
          <CardHeader>
            <CardTitle level={1}>Check your email</CardTitle>
            <CardDescription>
              If an account exists for <span className="font-medium text-foreground">{email}</span>,
              we&apos;ve sent a link to reset your password. It expires in 30 minutes.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <FieldDescription className="text-center">
              Didn&apos;t get it? Check your spam folder, or{' '}
              <Link
                to="/forgot-password"
                onClick={() => reset()}
                className="underline-offset-4 hover:underline"
              >
                try another email
              </Link>
              .
            </FieldDescription>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className={cn('flex flex-col gap-6', className)} {...props}>
      <Card>
        <CardHeader>
          <CardTitle level={1}>Reset your password</CardTitle>
          <CardDescription>
            Enter your email below and we&apos;ll send you a link to reset your password
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit}>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="email">Email</FieldLabel>
                <Input
                  id="email"
                  type="email"
                  placeholder="m@example.com"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                />
                <FieldError errors={getFieldErrors(error, 'email')} />
              </Field>
              <Field>
                <Button type="submit" disabled={isPending}>
                  {isPending ? 'Sending...' : 'Send reset link'}
                </Button>
                <FieldDescription className="text-center">
                  Remembered your password? <Link to="/login">Back to login</Link>
                </FieldDescription>
              </Field>
            </FieldGroup>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

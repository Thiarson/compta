import { Link } from '@tanstack/react-router';

import { cn } from '@/lib/utils';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { getFieldErrors } from '@/lib/api-error';
import { useForgotPasswordForm } from '@/features/auth/hooks/use-forgot-password-form';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field';
import { ParaglideMessage } from '@inlang/paraglide-js-react';
import { Strong } from '@/components/strong';
import { m } from '@/paraglide/messages';

export function ForgotPasswordForm({ className, ...props }: React.ComponentProps<'div'>) {
  const { email, setEmail, handleSubmit, reset, error, isPending, isSuccess } =
    useForgotPasswordForm();

  if (isSuccess) {
    return (
      <div className={cn('flex flex-col gap-6', className)} {...props}>
        <Card>
          <CardHeader>
            <CardTitle level={1}>{m.forgot_sent_title()}</CardTitle>
            <CardDescription>
              <ParaglideMessage
                message={m.forgot_sent_description}
                inputs={{ email }}
                markup={{ strong: Strong }}
              />
            </CardDescription>
          </CardHeader>
          <CardContent>
            <FieldDescription className="text-center">
              <ParaglideMessage
                message={m.forgot_sent_retry}
                markup={{
                  link: ({ children }) => (
                    <Link
                      to="/forgot-password"
                      onClick={() => reset()}
                      className="underline-offset-4 hover:underline"
                    >
                      {children}
                    </Link>
                  ),
                }}
              />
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
          <CardTitle level={1}>{m.forgot_title()}</CardTitle>
          <CardDescription>{m.forgot_description()}</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit}>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="email">{m.email()}</FieldLabel>
                <Input
                  id="email"
                  type="email"
                  placeholder={m.email_placeholder()}
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                />
                <FieldError errors={getFieldErrors(error, 'email')} />
              </Field>
              <Field>
                <Button type="submit" disabled={isPending}>
                  {isPending ? m.sending() : m.forgot_submit()}
                </Button>
                <FieldDescription className="text-center">
                  {m.forgot_remembered()} <Link to="/login">{m.forgot_back()}</Link>
                </FieldDescription>
              </Field>
            </FieldGroup>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

import { Link } from '@tanstack/react-router';

import { cn } from '@/lib/utils';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { getFieldErrors } from '@/lib/api-error';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field';
import { useLoginForm } from '@/features/auth/hooks/use-login-form';
import { m } from '@/paraglide/messages';

export function LoginForm({
  className,
  redirect,
  onSuccess,
  ...props
}: React.ComponentProps<'div'> & { redirect?: string; onSuccess?: () => void }) {
  const { email, setEmail, password, setPassword, handleSubmit, error, isPending } =
    useLoginForm(onSuccess);

  return (
    <div className={cn('flex flex-col gap-6', className)} {...props}>
      <Card>
        <CardHeader>
          <CardTitle level={1}>{m.login_title()}</CardTitle>
          <CardDescription>{m.login_description()}</CardDescription>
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
                <div className="flex items-center">
                  <FieldLabel htmlFor="password">{m.password()}</FieldLabel>
                  <Link
                    to="/forgot-password"
                    className="ml-auto inline-block text-sm underline-offset-4 hover:underline"
                  >
                    {m.login_forgot()}
                  </Link>
                </div>
                <Input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                />
                <FieldError errors={getFieldErrors(error, 'password')} />
              </Field>
              <Field>
                <Button type="submit" disabled={isPending}>
                  {isPending ? m.login_pending() : m.login_submit()}
                </Button>
                <FieldDescription className="text-center">
                  {m.login_no_account()}{' '}
                  <Link to="/signup" search={{ redirect }}>
                    {m.login_sign_up()}
                  </Link>
                </FieldDescription>
              </Field>
            </FieldGroup>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

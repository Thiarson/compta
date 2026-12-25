import { Link } from '@tanstack/react-router';

import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useSignupForm } from '@/features/auth/hooks/use-signup-form';
import { getFieldErrors } from '@/lib/api-error';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field';
import { m } from '@/paraglide/messages';

export function SignupForm({
  redirect,
  onSuccess,
  ...props
}: React.ComponentProps<typeof Card> & { redirect?: string; onSuccess?: () => void }) {
  const {
    username,
    setUsername,
    email,
    setEmail,
    password,
    setPassword,
    confirmPassword,
    setConfirmPassword,
    passwordsMatch,
    showMismatch,
    handleSubmit,
    error,
    isPending,
  } = useSignupForm(onSuccess);

  return (
    <Card {...props}>
      <CardHeader>
        <CardTitle level={1}>{m.signup_title()}</CardTitle>
        <CardDescription>{m.signup_description()}</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit}>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="username">{m.username()}</FieldLabel>
              <Input
                id="username"
                type="text"
                placeholder={m.username_placeholder()}
                autoComplete="username"
                required
                minLength={2}
                value={username}
                onChange={(event) => setUsername(event.target.value)}
              />
              <FieldError errors={getFieldErrors(error, 'username')} />
            </Field>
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
              <FieldLabel htmlFor="password">{m.password()}</FieldLabel>
              <Input
                id="password"
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
              <FieldError errors={getFieldErrors(error, 'password')} />
            </Field>
            <Field>
              <FieldLabel htmlFor="confirm-password">{m.confirm_password()}</FieldLabel>
              <Input
                id="confirm-password"
                type="password"
                autoComplete="new-password"
                required
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                aria-invalid={showMismatch}
              />
            </Field>
            <FieldGroup>
              <Field>
                <Button type="submit" disabled={isPending || !passwordsMatch}>
                  {isPending ? m.signup_pending() : m.signup_submit()}
                </Button>
                <FieldDescription className="px-6 text-center">
                  {m.signup_has_account()}{' '}
                  <Link to="/login" search={{ redirect }}>
                    {m.signup_sign_in()}
                  </Link>
                </FieldDescription>
              </Field>
            </FieldGroup>
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  );
}

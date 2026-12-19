import { Link } from '@tanstack/react-router';

import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useSignupForm } from '@/features/auth/hooks/use-signup-form';
import { getFieldErrors } from '@/lib/api-error';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field';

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
        <CardTitle level={1}>Create an account</CardTitle>
        <CardDescription>Enter your information below to create your account</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit}>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="username">Username</FieldLabel>
              <Input
                id="username"
                type="text"
                placeholder="John Doe"
                autoComplete="username"
                required
                minLength={2}
                value={username}
                onChange={(event) => setUsername(event.target.value)}
              />
              <FieldError errors={getFieldErrors(error, 'username')} />
            </Field>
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
              <FieldLabel htmlFor="password">Password</FieldLabel>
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
              <FieldLabel htmlFor="confirm-password">Confirm Password</FieldLabel>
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
                  {isPending ? 'Creating account...' : 'Create Account'}
                </Button>
                <FieldDescription className="px-6 text-center">
                  Already have an account?{' '}
                  <Link to="/login" search={{ redirect }}>
                    Sign in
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

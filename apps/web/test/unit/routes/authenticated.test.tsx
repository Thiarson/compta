import { screen } from '@testing-library/react';
import { http } from 'msw';
import { describe, expect, it } from 'vitest';

import { apiError, apiUrl, mockAppApi, mockSession, unverifiedUser } from '@test/helpers/handlers';
import { renderApp } from '@test/helpers/render';
import { server } from '@test/helpers/server';
import { silenceExpectedErrors } from '@test/helpers/console';

const accounts = [
  { id: 'a1', name: 'Cash', openingBalance: null },
  { id: 'a2', name: 'Bank', openingBalance: null },
];

describe('_authenticated guard', () => {
  it('sends a logged-out visitor to /login, remembering where they were going', async () => {
    mockSession(null);

    const { router } = await renderApp('/transactions?month=2025-06');

    expect(router.state.location.pathname).toBe('/login');
    expect(router.state.location.search).toEqual({ redirect: '/transactions?month=2025-06' });
  });

  it('shows the error page, not the login page, when the API is down', async () => {
    silenceExpectedErrors();
    server.use(http.get(apiUrl('/auth/me'), () => apiError(500, 'INTERNAL', 'Database down')));

    const { router } = await renderApp('/transactions?month=2025-06', { settle: false });

    expect(await screen.findByText('Something went wrong')).toBeInTheDocument();
    expect(router.state.location.pathname).not.toBe('/login');
  });

  it('sends a user with an unverified email to /verify-email', async () => {
    mockSession(unverifiedUser);

    const { router } = await renderApp('/transactions?month=2025-06');

    expect(router.state.location.pathname).toBe('/verify-email');
    expect(router.state.location.search).toEqual({ redirect: '/transactions?month=2025-06' });
  });
});

describe('pages', () => {
  it.each(['/categories', '/settings?tab=nope'])('%s does not break the app', async (path) => {
    mockAppApi({ accounts });
    await renderApp(path);

    expect(
      await screen.findByText(path === '/categories' ? 'Page not found' : 'Add account'),
    ).toBeInTheDocument();
  });
});

describe('/login when already signed in', () => {
  it.each([
    ['/login?redirect=/budget', '/budget'],
    ['/login', '/'],
  ])('%s ends up on %s', async (from, expected) => {
    mockAppApi({ accounts });
    // the session cache is filled by visiting a protected page first
    const { router } = await renderApp('/bills');

    await router.navigate({ href: from });

    expect(router.state.location.pathname).toBe(expected);
  });

  it('keeps the filters that were open', async () => {
    mockAppApi({ accounts });
    const { router } = await renderApp('/bills');

    const redirect = encodeURIComponent('/transactions?month=2025-06&account=a2');
    await router.navigate({ href: `/login?redirect=${redirect}` });

    expect(router.state.location.pathname).toBe('/transactions');
    expect(router.state.location.search).toEqual({ month: '2025-06', account: 'a2' });
  });
});

describe('error handling', () => {
  it('shows the not-found page for an unknown URL', async () => {
    mockSession(null);

    await renderApp('/does-not-exist');

    expect(await screen.findByText('Page not found')).toBeInTheDocument();
  });

  it('offers a retry when the accounts fail to load', async () => {
    mockAppApi({ accounts });
    server.use(http.get(apiUrl('/accounts'), () => apiError(500, 'INTERNAL', 'Database down')));

    await renderApp('/');

    expect(await screen.findByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });
});

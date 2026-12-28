import { screen } from '@testing-library/react';
import { http } from 'msw';
import { describe, expect, it } from 'vitest';

import {
  apiError,
  apiUrl,
  mockAccounts,
  mockActivities,
  mockPlan,
  mockCategories,
  mockSession,
  mockTransactions,
  unverifiedUser,
  verifiedUser,
} from '@test/helpers/handlers';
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

    const { router } = await renderApp('/accounts/a1');

    expect(router.state.location.pathname).toBe('/login');
    expect(router.state.location.search).toEqual({ redirect: '/accounts/a1' });
  });

  it('shows the error page, not the login page, when the API is down', async () => {
    silenceExpectedErrors();
    server.use(http.get(apiUrl('/auth/me'), () => apiError(500, 'INTERNAL', 'Database down')));

    const { router } = await renderApp('/accounts/a1', { settle: false });

    expect(await screen.findByText('Something went wrong')).toBeInTheDocument();
    expect(router.state.location.pathname).not.toBe('/login');
  });

  it('sends a user with an unverified email to /verify-email', async () => {
    mockSession(unverifiedUser);

    const { router } = await renderApp('/accounts/a1');

    expect(router.state.location.pathname).toBe('/verify-email');
    expect(router.state.location.search).toEqual({ redirect: '/accounts/a1' });
  });
});

describe('/ (index)', () => {
  it('redirects to the first account', async () => {
    mockSession(verifiedUser);
    mockAccounts(accounts);
    mockTransactions();
    mockCategories();
    mockActivities();
    mockPlan();

    const { router } = await renderApp('/');

    expect(router.state.location.pathname).toBe('/accounts/a1');
    expect(await screen.findByText('Current balance')).toBeInTheDocument();
  });

  it('shows the empty state when there are no accounts', async () => {
    mockSession(verifiedUser);
    mockAccounts([]);
    mockTransactions();
    mockCategories();
    mockActivities();
    mockPlan();

    const { router } = await renderApp('/');

    expect(router.state.location.pathname).toBe('/');
    expect(await screen.findByText('No accounts yet')).toBeInTheDocument();
  });
});

describe('/accounts/$accountId', () => {
  it('renders the dashboard for one of the user’s accounts', async () => {
    mockSession(verifiedUser);
    mockAccounts(accounts);
    mockTransactions();
    mockCategories();
    mockActivities();
    mockPlan();

    const { router } = await renderApp('/accounts/a2');

    expect(router.state.location.pathname).toBe('/accounts/a2');
    expect(await screen.findByText('Current balance')).toBeInTheDocument();
  });

  it('falls back to the first account for an id the user does not own', async () => {
    mockSession(verifiedUser);
    mockAccounts(accounts);
    mockTransactions();
    mockCategories();
    mockActivities();
    mockPlan();

    const { router } = await renderApp('/accounts/someone-elses-account');

    expect(router.state.location.pathname).toBe('/accounts/a1');
  });
});

describe('/login when already signed in', () => {
  it.each([
    ['/login?redirect=/accounts/a2', '/accounts/a2'],
    ['/login', '/accounts/a1'],
  ])('%s ends up on %s', async (from, expected) => {
    mockSession(verifiedUser);
    mockAccounts(accounts);
    mockTransactions();
    mockCategories();
    mockActivities();
    mockPlan();
    // the session cache is filled by visiting a protected page first
    const { router } = await renderApp('/accounts/a1');

    await router.navigate({ href: from });

    expect(router.state.location.pathname).toBe(expected);
  });

  it('keeps the day that was open on the dashboard', async () => {
    mockSession(verifiedUser);
    mockAccounts(accounts);
    mockTransactions();
    mockCategories();
    mockActivities();
    mockPlan();
    const { router } = await renderApp('/accounts/a1');

    const redirect = encodeURIComponent('/accounts/a2?date=2025-06-10&period=day');
    await router.navigate({ href: `/login?redirect=${redirect}` });

    expect(router.state.location.pathname).toBe('/accounts/a2');
    expect(router.state.location.search).toEqual({ date: '2025-06-10', period: 'day' });
  });
});

describe('error handling', () => {
  it('shows the not-found page for an unknown URL', async () => {
    mockSession(null);

    await renderApp('/does-not-exist');

    expect(await screen.findByText('Page not found')).toBeInTheDocument();
  });

  it('shows the error page when a route loader fails', async () => {
    silenceExpectedErrors();
    mockSession(verifiedUser);
    server.use(http.get(apiUrl('/accounts'), () => apiError(500, 'INTERNAL', 'Database down')));

    await renderApp('/');

    expect(await screen.findByText('Something went wrong')).toBeInTheDocument();
  });
});

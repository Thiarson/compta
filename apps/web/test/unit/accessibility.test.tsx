import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';

import { AuthPending } from '@/features/auth/components/auth-pending';
import {
  apiUrl,
  authPayload,
  mockAppApi,
  mockScheduledPayments,
  mockSession,
  unverifiedUser,
  validationError,
  verifiedUser,
} from '@test/helpers/handlers';
import { expectNoA11yViolations } from '@test/helpers/a11y';
import { renderApp } from '@test/helpers/render';
import { server } from '@test/helpers/server';

const accounts = [
  { id: 'a1', name: 'Cash', openingBalance: null },
  { id: 'a2', name: 'Bank', openingBalance: null },
];

const transactions = [
  {
    id: 't1',
    accountId: 'a1',
    lines: [{ categoryId: null, amount: 5000, description: null }],
    activityId: null,
    type: 'income' as const,
    amount: 5000,
    description: 'Salary',
    date: new Date().toLocaleDateString('en-CA'),
    createdAt: '2025-06-01T00:00:00.000Z',
  },
];

const activities = [{ id: 'v1', parentId: null, name: 'Garden', isArchived: false }];

const debt = {
  id: 'd1',
  kind: 'borrowed' as const,
  name: 'Rakoto',
  amount: 1000,
  date: '2025-06-01',
  accountId: null,
  activityId: null,
  dueDate: '2025-06-10',
  note: null,
  repayments: [],
};

const mockBudgetPage = () => {
  mockAppApi({
    accounts,
    categories: [{ id: 'c1', name: 'Groceries', type: 'expense', isArchived: false }],
  });
  server.use(
    http.get(apiUrl('/budgets'), () =>
      HttpResponse.json({
        plan: { month: '2025-06', income: 1000, amounts: [{ categoryId: 'c1', amount: 100 }] },
      }),
    ),
    http.get(apiUrl('/projects'), () => {
      const project = { amount: 1000, targetDate: null, finishedOn: null, moves: [] };
      return HttpResponse.json([
        { ...project, id: 'j1', name: 'Savings', kind: 'monthly' },
        { ...project, id: 'j2', name: 'Laptop', kind: 'target' },
        { ...project, id: 'j3', name: 'Phone', kind: 'target', finishedOn: '2025-06-01' },
      ]);
    }),
    http.get(apiUrl('/budgets/suggestions'), () =>
      HttpResponse.json({ income: null, amounts: [] }),
    ),
    http.get(apiUrl('/budgets/expenses'), () =>
      HttpResponse.json([
        { id: 'e1', categoryId: 'c1', description: 'Rice', amount: 150, date: '2025-06-01' },
      ]),
    ),
  );
};

const pages: [string, string, () => void, string][] = [
  ['login', '/login', () => {}, 'Login to your account'],
  ['signup', '/signup', () => {}, 'Create an account'],
  ['forgot password', '/forgot-password', () => {}, 'Reset your password'],
  [
    'reset password',
    '/reset-password?token=abc',
    () =>
      server.use(
        http.post(
          apiUrl('/auth/verify-password-reset'),
          () => new HttpResponse(null, { status: 204 }),
        ),
      ),
    'Set a new password',
  ],
  ['verify email', '/verify-email', () => mockSession(unverifiedUser), 'Verify your email'],
  ['not found', '/nope', () => mockSession(null), 'Page not found'],
  ['home', '/', () => mockAppApi({ accounts, transactions }), 'Latest transactions'],
  ['transactions', '/transactions', () => mockAppApi({ accounts, transactions }), 'Money in'],
  [
    'categories',
    '/settings?tab=categories',
    () =>
      mockAppApi({
        accounts,
        categories: [{ id: 'c1', name: 'Groceries', type: 'expense', isArchived: false }],
      }),
    'Groceries',
  ],
  [
    'home of a business',
    '/',
    () => mockAppApi({ accounts, transactions, activities, debts: [debt] }),
    'Result of each activity this month',
  ],
  [
    'reports',
    '/reports',
    () => mockAppApi({ accounts, transactions, activities }),
    'Result by activity',
  ],
  [
    'activities',
    '/settings?tab=activities',
    () => mockAppApi({ accounts, activities }),
    'Add activity',
  ],
  ['accounts', '/settings', () => mockAppApi({ accounts, transactions }), 'Add account'],
  [
    'bills and debts',
    '/bills',
    () => {
      mockAppApi({ accounts, debts: [debt] });
      mockScheduledPayments([
        {
          id: 'p1',
          name: 'Internet',
          amount: 95_000,
          isApproximate: true,
          repeat: 'monthly',
          dueDate: '2025-06-10',
          dueDay: 10,
          categoryId: null,
          activityId: null,
        },
      ]);
    },
    'Rakoto',
  ],
  ['budget', '/budget', mockBudgetPage, 'Groceries'],
  ['budget form', '/budget/edit', mockBudgetPage, 'Groceries (Ar)'],
  ['home without accounts', '/', () => mockAppApi(), 'No accounts yet'],
];

describe('pages have no detectable accessibility violations', () => {
  it.each(pages)('%s', async (_name, path, mock, ready) => {
    mock();
    await renderApp(path);
    await screen.findAllByText(ready);

    await expectNoA11yViolations();
  });
});

describe('dialogs', () => {
  async function renderPage(path = '/transactions', ready = 'Salary') {
    mockAppApi({ accounts, transactions });
    await renderApp(path);
    await screen.findByText(ready);
    return userEvent.setup();
  }

  it('add transaction: accessible, moves focus inside, and gives it back on Escape', async () => {
    const user = await renderPage();
    const trigger = screen.getByRole('button', { name: 'Add transaction' });

    await user.click(trigger);
    const dialog = await screen.findByRole('dialog', { name: 'Add transaction' });

    expect(dialog).toContainElement(document.activeElement as HTMLElement);
    await expectNoA11yViolations(dialog);

    await user.keyboard('{Escape}');

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(trigger).toHaveFocus());
  });

  it('edit transaction: accessible, moves focus inside, and gives it back on Escape', async () => {
    const user = await renderPage();
    const trigger = screen.getByRole('button', { name: 'Edit Salary' });

    await user.click(trigger);
    const dialog = await screen.findByRole('dialog', { name: 'Edit transaction' });

    await waitFor(() => expect(dialog).toContainElement(document.activeElement as HTMLElement));
    await expectNoA11yViolations(dialog);

    await user.keyboard('{Escape}');

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(trigger).toHaveFocus());
  });

  it('search: accessible with results, and focuses the field', async () => {
    const user = await renderPage();

    await user.click(screen.getByRole('button', { name: 'Search' }));
    const dialog = await screen.findByRole('dialog', { name: 'Search transactions' });
    const input = within(dialog).getByRole('combobox', { name: 'Search transactions' });

    await waitFor(() => expect(input).toHaveFocus());
    await user.type(input, 'sal');
    await expectNoA11yViolations(dialog);
  });

  it('delete transaction: accessible, and Escape closes it without deleting', async () => {
    const user = await renderPage();
    let deleted = false;
    server.use(
      http.delete(apiUrl('/transactions/:id'), () => {
        deleted = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );

    await user.click(screen.getByRole('button', { name: 'Delete Salary' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete transaction?' });
    await expectNoA11yViolations(dialog);

    await user.keyboard('{Escape}');

    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(deleted).toBe(false);
  });

  it('delete account: focuses the confirmation field and submits it with Enter', async () => {
    const user = await renderPage('/settings', 'Add account');
    let deletedId: string | undefined;
    server.use(
      http.delete(apiUrl('/accounts/:id'), ({ params }) => {
        deletedId = params.id as string;
        return new HttpResponse(null, { status: 204 });
      }),
    );

    await user.click(await screen.findByRole('button', { name: 'Delete Bank' }));
    const dialog = await screen.findByRole('alertdialog');
    const confirm = within(dialog).getByLabelText(/to confirm/);

    expect(confirm).toHaveFocus();
    await expectNoA11yViolations(dialog);

    await user.type(confirm, 'Bank{Enter}');

    await waitFor(() => expect(deletedId).toBe('a2'));
  });
});

describe('forms', () => {
  it('login can be submitted from the keyboard', async () => {
    let body: unknown;
    server.use(
      http.post(apiUrl('/auth/login'), async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(authPayload(verifiedUser));
      }),
    );
    mockAppApi();
    await renderApp('/login');
    const user = userEvent.setup();

    await user.type(await screen.findByLabelText('Email'), 'jane@example.com');
    await user.type(screen.getByLabelText('Password'), 'password123{Enter}');

    await waitFor(() =>
      expect(body).toEqual({ email: 'jane@example.com', password: 'password123' }),
    );
  });

  it('announces field errors to assistive technology', async () => {
    server.use(
      http.post(apiUrl('/auth/login'), () =>
        validationError({ password: 'Password must be at least 8 characters' }),
      ),
    );
    await renderApp('/login');
    const user = userEvent.setup();

    await user.type(await screen.findByLabelText('Email'), 'jane@example.com');
    await user.type(screen.getByLabelText('Password'), 'short{Enter}');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Password must be at least 8 characters',
    );
  });

  it('flags a password mismatch as invalid and announces it', async () => {
    server.use(
      http.post(
        apiUrl('/auth/verify-password-reset'),
        () => new HttpResponse(null, { status: 204 }),
      ),
    );
    await renderApp('/reset-password?token=abc');
    const user = userEvent.setup();

    await user.type(await screen.findByLabelText('New password'), 'new-password-1');
    await user.type(screen.getByLabelText('Confirm new password'), 'different');

    expect(screen.getByLabelText('Confirm new password')).toBeInvalid();
    expect(screen.getByRole('alert')).toHaveTextContent("Passwords don't match");
  });
});

describe('loading states', () => {
  it('are announced politely with a status role', () => {
    render(<AuthPending title="Verifying link…" />);

    const status = screen.getByRole('status');
    expect(status).toHaveAttribute('aria-live', 'polite');
    expect(status).toHaveTextContent('Verifying link…');
  });
});

import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { expectNoA11yViolations } from '@test/helpers/a11y';
import { apiError, apiUrl, mockDashboardApi, mockDebts } from '@test/helpers/handlers';
import { renderApp } from '@test/helpers/render';
import { server } from '@test/helpers/server';

import type { AllDebtsResponse } from '@compta/contracts';

const lent: AllDebtsResponse[number] = {
  id: 'd1',
  kind: 'lent',
  name: 'Rakoto',
  amount: 300_000,
  date: '2025-05-01',
  accountId: 'a1',
  activityId: null,
  dueDate: '2025-06-10',
  note: 'Motorbike',
  repayments: [{ id: 'r1', accountId: 'a1', amount: 100_000, interest: 0, date: '2025-05-20' }],
};
const loan: AllDebtsResponse[number] = {
  id: 'd2',
  kind: 'borrowed',
  name: 'Bank',
  amount: 1_000_000,
  date: '2025-01-01',
  accountId: 'closed',
  activityId: 'v1',
  dueDate: '2025-06-20',
  note: null,
  repayments: [
    { id: 'r2', accountId: 'closed', amount: 80_000, interest: 20_000, date: '2025-02-01' },
  ],
};
const settled: AllDebtsResponse[number] = {
  ...lent,
  id: 'd3',
  kind: 'paid_for_me',
  name: 'Soa',
  amount: 50_000,
  dueDate: '2025-06-01',
  note: null,
  repayments: [{ id: 'r3', accountId: 'a1', amount: 50_000, interest: 0, date: '2025-05-20' }],
};

async function renderDebts(debts = [lent, loan, settled]) {
  const store = { list: debts, sent: [] as { path: string; body: unknown }[] };
  mockDashboardApi({
    accounts: [
      { id: 'a1', name: 'Cash', openingBalance: null },
      { id: 'a2', name: 'Savings', openingBalance: null },
    ],
    categories: [
      { id: 'c1', name: 'Old', type: 'expense', isArchived: true },
      { id: 'c2', name: 'Interest', type: 'expense', isArchived: false },
      { id: 'c3', name: 'Gains', type: 'income', isArchived: false },
    ],
    activities: [{ id: 'v1', parentId: null, name: 'Garden', isArchived: true }],
  });
  const record = async (request: Request) => {
    const path = `${request.method} ${new URL(request.url).pathname.replace('/api/v1', '')}`;
    const text = await request.text();
    store.sent.push({ path, body: text && JSON.parse(text) });
  };
  server.use(
    http.get(apiUrl('/debts'), () => HttpResponse.json(store.list)),
    http.post(apiUrl('/debts/:path'), async ({ request }) => {
      await record(request);
      return HttpResponse.json(lent, { status: 201 });
    }),
    http.post(apiUrl('/debts/:id/repayments'), async ({ request }) => {
      await record(request);
      return new HttpResponse(null, { status: 204 });
    }),
    http.put(apiUrl('/debts/:id'), async ({ request }) => {
      await record(request);
      return new HttpResponse(null, { status: 204 });
    }),
    http.delete(apiUrl('/debts/:id'), async ({ params, request }) => {
      await record(request);
      store.list = store.list.filter(({ id }) => id !== params.id);
      return new HttpResponse(null, { status: 204 });
    }),
    http.delete(apiUrl('/debts/:id/repayments/:repaymentId'), async ({ params, request }) => {
      await record(request);
      store.list = store.list.map((debt) => ({
        ...debt,
        repayments: debt.repayments.filter(({ id }) => id !== params.repaymentId),
      }));
      return new HttpResponse(null, { status: 204 });
    }),
  );
  await renderApp('/debts');
  await screen.findByText('Owed to me');
  return { store, user: userEvent.setup() };
}

const plain = (element: Element | null) => element?.textContent?.replace(/\s/g, ' ');
const figure = (label: string) =>
  plain(screen.getByText(label, { selector: 'dt' }).nextElementSibling);
const listed = () =>
  within(screen.getByRole('list', { name: 'Debts' }))
    .getAllByRole('listitem')
    .map(plain);
const dialogClosed = () => waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

beforeEach(() => {
  // only Date is faked so timers, MSW and queries keep working
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2025, 5, 15, 12, 0));
});
afterEach(() => vi.useRealTimers());

describe('Debts page', () => {
  it('shows what is left on each side, and the repaid debts apart', async () => {
    const { user } = await renderDebts();

    expect(figure('Owed to me')).toBe('200 000 Ar');
    expect(figure('I owe')).toBe('920 000 Ar');
    expect(listed()).toEqual([
      'RakotoI lent · Late since Jun 10100 000 Ar of 300 000 Ar repaid200 000 ArRepayment',
      'BankI borrowed · Due Jun 2080 000 Ar of 1 000 000 Ar repaid920 000 ArRepayment',
    ]);

    await user.click(screen.getByRole('button', { name: 'Paid' }));
    expect(listed()).toEqual(['SoaPaid for me · Repaid50 000 Ar']);
  });

  it('adds money lent', async () => {
    const { store, user } = await renderDebts([]);
    expect(screen.getByText('Nothing left to repay.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Add debt' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Add debt' }));
    await user.click(dialog.getByRole('button', { name: 'Add debt' }));
    expect(dialog.getByText('Name must be at least 2 characters')).toBeInTheDocument();
    expect(dialog.getByText('Amount must be greater than 0')).toBeInTheDocument();

    await user.type(dialog.getByLabelText('Amount (Ar)'), '5000');
    await user.type(dialog.getByLabelText('Person or bank'), ' Hery ');
    await user.type(dialog.getByLabelText('Due date (optional)'), '2025-07-01');
    await user.click(dialog.getByRole('button', { name: 'Add debt' }));

    await dialogClosed();
    expect(store.sent).toEqual([
      {
        path: 'POST /debts/loans',
        body: {
          kind: 'lent',
          name: 'Hery',
          amount: 5000,
          accountId: 'a1',
          activityId: null,
          date: '2025-06-15',
          dueDate: '2025-07-01',
          note: null,
        },
      },
    ]);
  });

  it('adds a debt I already had, without an account', async () => {
    const { store, user } = await renderDebts([]);

    await user.click(screen.getByRole('button', { name: 'Add debt' }));
    const dialog = within(await screen.findByRole('dialog'));
    expect(dialog.getByLabelText('Take this money from an account')).toBeChecked();
    await user.click(dialog.getByRole('button', { name: 'I borrowed' }));
    await user.click(dialog.getByLabelText('Add this money to an account'));
    expect(dialog.queryByLabelText('Account')).toBeNull();
    expect(dialog.getByText(/what is left to repay today/)).toBeInTheDocument();
    await user.type(dialog.getByLabelText('Amount (Ar)'), '5000');
    await user.type(dialog.getByLabelText('Person or bank'), 'Bank');
    await user.click(dialog.getByRole('button', { name: 'Add debt' }));

    await dialogClosed();
    expect(store.sent).toMatchObject([
      { path: 'POST /debts/loans', body: { kind: 'borrowed', accountId: null, amount: 5000 } },
    ]);
  });

  it('adds an expense paid for me, with a category and no account', async () => {
    const { store, user } = await renderDebts([]);

    await user.click(screen.getByRole('button', { name: 'Add debt' }));
    const dialog = within(await screen.findByRole('dialog'));
    await user.click(dialog.getByRole('button', { name: 'Paid for me' }));
    expect(dialog.getByText(/counts as an expense that day/)).toBeInTheDocument();
    expect(dialog.queryByLabelText('Account')).toBeNull();
    await user.type(dialog.getByLabelText('Amount (Ar)'), '5000');
    await user.type(dialog.getByLabelText('Person or bank'), 'Hery');
    await user.click(dialog.getByLabelText('Category'));
    const options = within(await screen.findByRole('listbox')).getAllByRole('option');
    expect(options.map((option) => option.textContent)).toEqual(['Uncategorized', 'Interest']);
    await user.click(options[1]);
    await user.click(dialog.getByRole('button', { name: 'Add debt' }));

    await dialogClosed();
    expect(store.sent).toMatchObject([
      { path: 'POST /debts/paid-for-me', body: { name: 'Hery', categoryId: 'c2', amount: 5000 } },
    ]);
  });

  it('repays with interest, keeping the archived activity of the debt', async () => {
    const { store, user } = await renderDebts();

    await user.click(screen.getByRole('button', { name: 'Repayment: Bank' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Repayment: Bank' }));
    expect(dialog.getByLabelText('Amount paid (Ar)')).toHaveValue(920_000);
    expect(dialog.getByLabelText('Activity')).toHaveTextContent('Garden (archived)');
    expect(dialog.queryByLabelText('Interest category')).toBeNull();
    await user.clear(dialog.getByLabelText('Amount paid (Ar)'));
    await user.type(dialog.getByLabelText('Amount paid (Ar)'), '100000');
    await user.type(dialog.getByLabelText('Including interest (Ar, optional)'), '20000');
    await user.click(dialog.getByLabelText('Interest category'));
    await user.click(await screen.findByRole('option', { name: 'Interest' }));
    await user.click(dialog.getByRole('button', { name: 'Record repayment' }));

    await dialogClosed();
    expect(store.sent).toEqual([
      {
        path: 'POST /debts/d2/repayments',
        body: {
          accountId: 'a1',
          categoryId: 'c2',
          activityId: 'v1',
          amount: 100_000,
          interest: 20_000,
          date: '2025-06-15',
        },
      },
    ]);
  });

  it('explains that a repayment is too high', async () => {
    const { user } = await renderDebts();
    server.use(
      http.post(apiUrl('/debts/:id/repayments'), () => apiError(409, 'DEBT_OVERPAID', 'Too much')),
    );

    await user.click(screen.getByRole('button', { name: 'Repayment: Rakoto' }));
    const dialog = within(await screen.findByRole('dialog'));
    await user.click(dialog.getByRole('button', { name: 'Record repayment' }));

    expect(await dialog.findByRole('alert')).toHaveTextContent('more than what is left');
  });

  it('shows the history, where a repayment can be deleted', async () => {
    const { store, user } = await renderDebts();

    await user.click(screen.getByRole('button', { name: 'Rakoto' }));
    const sheet = await screen.findByRole('dialog', { name: 'Rakoto' });
    expect(within(sheet).getByText('Motorbike')).toBeInTheDocument();
    await expectNoA11yViolations(sheet);
    await user.click(within(sheet).getByRole('button', { name: 'Delete the repayment of May 20' }));
    const confirm = within(await screen.findByRole('alertdialog'));
    await user.click(confirm.getByRole('button', { name: 'Delete' }));

    await waitFor(() => expect(plain(sheet)).toContain('300 000 Ar left'));
    expect(store.sent).toMatchObject([{ path: 'DELETE /debts/d1/repayments/r1' }]);
  });

  it('keeps the repayments made from a deleted account', async () => {
    const { user } = await renderDebts();

    await user.click(screen.getByRole('button', { name: 'Bank' }));
    const sheet = await screen.findByRole('dialog', { name: 'Bank' });

    expect(plain(sheet)).toContain('+ 20 000 Ar interest');
    expect(within(sheet).queryByRole('button', { name: /Delete the repayment/ })).toBeNull();
  });

  it('edits the details of a debt', async () => {
    const { store, user } = await renderDebts();

    await user.click(screen.getByRole('button', { name: 'Rakoto' }));
    await user.click(await screen.findByRole('button', { name: 'Edit' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Edit debt' }));
    await user.clear(dialog.getByLabelText('Due date (optional)'));
    await user.clear(dialog.getByLabelText('Amount (Ar)'));
    await user.type(dialog.getByLabelText('Amount (Ar)'), '250000');
    expect(dialog.getByLabelText('Date')).toHaveValue('2025-05-01');
    await user.clear(dialog.getByLabelText('Date'));
    await user.type(dialog.getByLabelText('Date'), '2025-04-20');
    await user.click(dialog.getByRole('button', { name: 'Save changes' }));

    await dialogClosed();
    expect(store.sent).toEqual([
      {
        path: 'PUT /debts/d1',
        body: {
          name: 'Rakoto',
          amount: 250_000,
          date: '2025-04-20',
          dueDate: null,
          note: 'Motorbike',
        },
      },
    ]);
  });

  it('explains why the amount and date cannot change once its account is deleted', async () => {
    const { user } = await renderDebts();

    await user.click(screen.getByRole('button', { name: 'Bank' }));
    await user.click(await screen.findByRole('button', { name: 'Edit' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Edit debt' }));

    expect(dialog.getByText(/its account was deleted/)).toBeInTheDocument();
    expect(dialog.queryByLabelText('Amount (Ar)')).toBeNull();
    expect(dialog.queryByLabelText('Date')).toBeNull();
  });

  it('deletes a debt after confirmation', async () => {
    const { user } = await renderDebts();

    await user.click(screen.getByRole('button', { name: 'Rakoto' }));
    await user.click(await screen.findByRole('button', { name: 'Delete' }));
    const dialog = within(await screen.findByRole('alertdialog', { name: 'Delete Rakoto?' }));
    await user.click(dialog.getByRole('button', { name: 'Delete' }));

    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(figure('Owed to me')).toBe('0 Ar');
  });

  it('shows a single day from the calendar, then everything again', async () => {
    const { user } = await renderDebts();

    await user.click(screen.getByRole('button', { name: /June 20, 2025, Bank.*due/ }));
    expect(listed()).toHaveLength(1);

    await user.click(screen.getByRole('button', { name: 'Sunday, June 1, 2025' }));
    expect(screen.getByText('No debt due that day.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Show all' }));
    expect(listed()).toHaveLength(2);
  });

  it('offers a retry when the debts fail to load', async () => {
    mockDashboardApi();
    server.use(http.get(apiUrl('/debts'), () => apiError(500, 'INTERNAL', 'Database down')));
    await renderApp('/debts');

    const retry = await screen.findByRole('button', { name: 'Try again' });
    mockDebts([]);
    await userEvent.setup().click(retry);

    expect(await screen.findByText('Nothing left to repay.')).toBeInTheDocument();
  });
});

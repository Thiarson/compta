import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { apiError, apiUrl, mockDashboardApi, mockScheduledPayments } from '@test/helpers/handlers';
import { renderApp } from '@test/helpers/render';
import { server } from '@test/helpers/server';

import type {
  AllDebtsResponse,
  AllScheduledPaymentsResponse,
  CreateScheduledPaymentBody,
  PayScheduledPaymentBody,
} from '@compta/contracts';

const internet = {
  id: 'p1',
  name: 'Internet',
  amount: 95_000,
  isApproximate: false,
  repeat: 'monthly' as const,
  dueDate: '2025-06-10',
  dueDay: 10,
  categoryId: 'c1',
  activityId: 'v1',
};
const payments: AllScheduledPaymentsResponse = [
  internet,
  {
    ...internet,
    id: 'p2',
    name: 'Electricity',
    amount: 80_000,
    isApproximate: true,
    dueDate: '2025-06-18',
    dueDay: 18,
  },
  {
    ...internet,
    id: 'p3',
    name: 'Insurance',
    amount: 300_000,
    repeat: 'yearly',
    dueDate: '2025-09-01',
    dueDay: 1,
  },
];

async function renderUpcoming(initial = payments, debts: AllDebtsResponse = []) {
  const store = {
    list: initial,
    saved: [] as CreateScheduledPaymentBody[],
    paid: [] as PayScheduledPaymentBody[],
  };
  mockDashboardApi({
    accounts: [
      { id: 'a1', name: 'Cash', openingBalance: null },
      { id: 'a2', name: 'Bank', openingBalance: null },
    ],
    transactions: [
      {
        id: 't1',
        accountId: 'a1',
        categoryId: null,
        activityId: null,
        type: 'income',
        amount: 500_000,
        description: 'Salary',
        date: '2025-06-01',
        createdAt: '2025-06-01T00:00:00.000Z',
      },
    ],
    categories: [
      { id: 'c1', name: 'Old bills', type: 'expense', isArchived: true },
      { id: 'c2', name: 'Housing', type: 'expense', isArchived: false },
      { id: 'c3', name: 'Sales', type: 'income', isArchived: false },
    ],
    activities: [{ id: 'v1', parentId: null, name: 'Garden', isArchived: false }],
    debts,
  });
  server.use(
    http.get(apiUrl('/scheduled-payments'), () => HttpResponse.json(store.list)),
    http.post(apiUrl('/scheduled-payments'), async ({ request }) => {
      const body = (await request.json()) as CreateScheduledPaymentBody;
      store.saved.push(body);
      const created = { ...body, id: 'p-new', dueDay: Number(body.dueDate.slice(8)) };
      store.list = [...store.list, created];
      return HttpResponse.json(created, { status: 201 });
    }),
    http.put(apiUrl('/scheduled-payments/:id'), async ({ params, request }) => {
      const body = (await request.json()) as CreateScheduledPaymentBody;
      store.saved.push(body);
      store.list = store.list.map((item) => (item.id === params.id ? { ...item, ...body } : item));
      return HttpResponse.json(store.list.find((item) => item.id === params.id));
    }),
    http.delete(apiUrl('/scheduled-payments/:id'), ({ params }) => {
      store.list = store.list.filter((item) => item.id !== params.id);
      return new HttpResponse(null, { status: 204 });
    }),
    http.post(apiUrl('/scheduled-payments/:id/pay'), async ({ params, request }) => {
      store.paid.push((await request.json()) as PayScheduledPaymentBody);
      store.list = store.list.map((item) =>
        item.id === params.id ? { ...item, dueDate: '2025-07-10' } : item,
      );
      return new HttpResponse(null, { status: 204 });
    }),
  );
  await renderApp('/upcoming');
  await screen.findByText(initial.length > 0 ? 'In your accounts' : 'No payments planned yet.');
  return { store, user: userEvent.setup() };
}

const plain = (element: HTMLElement) => element.textContent?.replace(/\s/g, ' ');
const listed = (name: string) =>
  within(screen.getByRole('list', { name }))
    .getAllByRole('listitem')
    .map((item) => item.querySelector('p')?.textContent);
const figure = (label: string) =>
  plain(screen.getByText(label, { selector: 'dt' }).nextElementSibling as HTMLElement);
const dialogClosed = () => waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

beforeEach(() => {
  // only Date is faked so timers, MSW and queries keep working
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2025, 5, 15, 12, 0));
});
afterEach(() => vi.useRealTimers());

describe('Upcoming page', () => {
  it('lists late payments first, and the total due next to the money in the accounts', async () => {
    await renderUpcoming();

    expect(screen.getAllByRole('heading', { level: 2 }).map((title) => title.textContent)).toEqual([
      'Late',
      'Next 30 days',
      'Later',
    ]);
    expect(listed('Late')).toEqual(['Internet']);
    expect(listed('Next 30 days')).toEqual(['Electricity', 'Internet']);
    expect(listed('Later')).toEqual(['Insurance']);
    expect(figure('To pay in the next 30 days')).toBe('~ about 270 000 Ar');
    expect(figure('In your accounts')).toBe('500 000 Ar');
  });

  it('pays the earliest date with the chosen amount, account and day', async () => {
    const { store, user } = await renderUpcoming();
    expect(screen.getByRole('button', { name: 'Pay Internet, Jul 10' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Pay Internet, Jun 10' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Pay Internet' }));
    await user.clear(dialog.getByLabelText('Amount (Ar)'));
    await user.type(dialog.getByLabelText('Amount (Ar)'), '97500');
    await user.click(dialog.getByLabelText('Account'));
    await user.click(await screen.findByRole('option', { name: 'Bank' }));
    await user.click(dialog.getByRole('button', { name: 'Record payment' }));

    await dialogClosed();
    expect(store.paid).toEqual([
      { accountId: 'a2', amount: 97_500, date: '2025-06-15', dueDate: '2025-06-10' },
    ]);
    expect(screen.queryByRole('list', { name: 'Late' })).toBeNull();
  });

  it('lists a debt I owe, which is repaid from here', async () => {
    const { user } = await renderUpcoming(payments, [
      {
        id: 'd1',
        kind: 'borrowed',
        name: 'Rakoto',
        amount: 30_000,
        date: '2025-05-01',
        accountId: null,
        activityId: null,
        dueDate: '2025-06-20',
        note: null,
        repayments: [],
      },
    ]);
    const repaid: unknown[] = [];
    server.use(
      http.post(apiUrl('/debts/d1/repayments'), async ({ request }) => {
        repaid.push(await request.json());
        return new HttpResponse(null, { status: 204 });
      }),
    );

    expect(listed('Next 30 days')).toEqual(['Electricity', 'Rakoto', 'Internet']);
    expect(figure('To pay in the next 30 days')).toBe('~ about 300 000 Ar');
    expect(screen.getByRole('link', { name: 'See Rakoto in your debts' })).toHaveAttribute(
      'href',
      '/debts',
    );
    await user.click(screen.getByRole('button', { name: 'Pay Rakoto, Jun 20' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Repayment: Rakoto' }));
    await user.click(dialog.getByRole('button', { name: 'Record repayment' }));

    await dialogClosed();
    expect(repaid).toMatchObject([{ accountId: 'a1', amount: 30_000, interest: 0 }]);
  });

  it('explains that a payment was already made elsewhere', async () => {
    const { user } = await renderUpcoming();
    server.use(
      http.post(apiUrl('/scheduled-payments/:id/pay'), () =>
        apiError(409, 'SCHEDULED_PAYMENT_CHANGED', 'Changed'),
      ),
    );

    await user.click(screen.getByRole('button', { name: 'Pay Internet, Jun 10' }));
    const dialog = within(await screen.findByRole('dialog'));
    await user.click(dialog.getByRole('button', { name: 'Record payment' }));

    expect(await dialog.findByRole('alert')).toHaveTextContent('already paid or changed');
  });

  it('adds a payment, offering only active expense categories', async () => {
    const { store, user } = await renderUpcoming([]);

    await user.click(screen.getByRole('button', { name: 'Add payment' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Add payment' }));
    await user.click(dialog.getByRole('button', { name: 'Add payment' }));
    expect(dialog.getByText('Name must be at least 2 characters')).toBeInTheDocument();
    expect(dialog.getByText('Amount must be greater than 0')).toBeInTheDocument();

    await user.type(dialog.getByLabelText('Name'), ' Rent ');
    await user.type(dialog.getByLabelText('Amount (Ar)'), '200000');
    await user.click(dialog.getByLabelText('The amount changes each time'));
    await user.click(dialog.getByLabelText('Repeat'));
    await user.click(await screen.findByRole('option', { name: 'Quarterly' }));
    await user.click(dialog.getByLabelText('Category'));
    const options = within(await screen.findByRole('listbox')).getAllByRole('option');
    expect(options.map((option) => option.textContent)).toEqual(['Uncategorized', 'Housing']);
    await user.click(options[1]);
    await user.click(dialog.getByRole('button', { name: 'Add payment' }));

    await dialogClosed();
    expect(store.saved).toEqual([
      {
        name: 'Rent',
        amount: 200_000,
        isApproximate: true,
        repeat: 'quarterly',
        dueDate: '2025-06-15',
        categoryId: 'c2',
        activityId: null,
      },
    ]);
    expect(listed('Next 30 days')).toEqual(['Rent']);
  });

  it('edits a payment, which keeps its archived category', async () => {
    const { store, user } = await renderUpcoming();

    await user.click(screen.getByRole('button', { name: 'More for Internet, Jun 10' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Edit' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Edit payment' }));
    expect(dialog.getByLabelText('Category')).toHaveTextContent('Old bills (archived)');
    await user.clear(dialog.getByLabelText('Name'));
    await user.type(dialog.getByLabelText('Name'), 'Fibre');
    await user.click(dialog.getByRole('button', { name: 'Save changes' }));

    await dialogClosed();
    expect(store.saved).toMatchObject([
      { name: 'Fibre', dueDate: '2025-06-10', categoryId: 'c1', activityId: 'v1' },
    ]);
    expect(listed('Late')).toEqual(['Fibre']);
  });

  it('deletes a payment after confirmation', async () => {
    const { user } = await renderUpcoming();

    await user.click(screen.getByRole('button', { name: 'More for Insurance, Sep 1' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Delete' }));
    const dialog = within(await screen.findByRole('alertdialog', { name: 'Delete Insurance?' }));
    await user.click(dialog.getByRole('button', { name: 'Delete' }));

    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(screen.queryByRole('list', { name: 'Later' })).toBeNull();
  });

  it('shows a single day from the calendar, then everything again', async () => {
    const { user } = await renderUpcoming();

    await user.click(screen.getByRole('button', { name: /June 18, 2025, Electricity.*due/ }));
    expect(listed('Wednesday, June 18')).toEqual(['Electricity']);
    expect(screen.queryByRole('list', { name: 'Late' })).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Friday, June 20, 2025' }));
    expect(screen.getByText('Nothing due that day.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Show all' }));
    expect(listed('Late')).toEqual(['Internet']);
  });

  it('estimates the next 12 months, with the payments of each one', async () => {
    const { user } = await renderUpcoming();

    await user.click(screen.getByRole('button', { name: '12 months' }));

    // 12 × 95 000 + 12 × 80 000 + 300 000
    expect(figure('Next 12 months')).toBe('~ about 2 400 000 Ar');
    expect(figure('Monthly average')).toBe('~ about 200 000 Ar');
    expect(screen.getByText(/not your daily spending/)).toBeInTheDocument();

    const september = screen.getByText('September 2025').closest('details') as HTMLDetailsElement;
    expect(within(september).getByText('Sep 1 · Insurance')).not.toBeVisible();
    await user.click(screen.getByText('September 2025'));
    expect(within(september).getByText('Sep 1 · Insurance')).toBeVisible();
  });

  it('offers a retry when the payments fail to load', async () => {
    mockDashboardApi();
    server.use(
      http.get(apiUrl('/scheduled-payments'), () => apiError(500, 'INTERNAL', 'Database down')),
    );
    await renderApp('/upcoming');

    const retry = await screen.findByRole('button', { name: 'Try again' });
    mockScheduledPayments([]);
    await userEvent.setup().click(retry);

    expect(await screen.findByText('No payments planned yet.')).toBeInTheDocument();
  });
});

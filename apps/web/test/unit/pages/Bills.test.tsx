import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { apiError, apiUrl, mockAppApi, mockScheduledPayments } from '@test/helpers/handlers';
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

async function renderBills(initial = payments, debts: AllDebtsResponse = []) {
  const store = {
    list: initial,
    saved: [] as CreateScheduledPaymentBody[],
    paid: [] as PayScheduledPaymentBody[],
  };
  mockAppApi({
    accounts: [
      { id: 'a1', name: 'Cash', openingBalance: null },
      { id: 'a2', name: 'Bank', openingBalance: null },
    ],
    transactions: [
      {
        id: 't1',
        accountId: 'a1',
        lines: [{ categoryId: null, amount: 500_000, description: null }],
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
  await renderApp('/bills');
  await screen.findByRole('heading', { name: 'To pay' });
  return { store, user: userEvent.setup() };
}

const plain = (element: HTMLElement) => element.textContent?.replace(/\s/g, ' ');
const page = () => within(screen.getByRole('main'));
const listed = (name: string) =>
  within(page().getByRole('list', { name }))
    .getAllByRole('listitem')
    .map((item) => item.querySelector('p')?.textContent);
const dialogClosed = () => waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

beforeEach(() => {
  // only Date is faked so timers, MSW and queries keep working
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2025, 5, 15, 12, 0));
});
afterEach(() => vi.useRealTimers());

describe('Bills', () => {
  it('lists late bills first, and says if the accounts cover what is due', async () => {
    await renderBills();

    expect(
      page()
        .getAllByRole('heading', { level: 3 })
        .map((title) => title.textContent),
    ).toEqual(['Late', 'Later', 'After 30 days']);
    expect(listed('Late')).toEqual(['Internet']);
    expect(listed('Later')).toEqual(['Electricity', 'Internet']);
    expect(listed('After 30 days')).toEqual(['Insurance']);
    expect(plain(screen.getByText(/to pay within 30 days/))).toBe(
      'About 270 000 Ar to pay within 30 days',
    );
    expect(plain(screen.getByText(/^Your accounts hold/))).toBe(
      'Your accounts hold 500 000 Ar, enough to cover it.',
    );
  });

  it('says how much is missing when the accounts do not cover what is due', async () => {
    await renderBills([{ ...internet, repeat: 'once', amount: 620_000 }]);

    expect(plain(screen.getByText(/^Your accounts hold/))).toBe(
      'Your accounts hold 500 000 Ar, 120 000 Ar short of it.',
    );
  });

  it('pays the earliest date with the chosen amount, account and day', async () => {
    const { store, user } = await renderBills();
    expect(screen.getByRole('button', { name: 'Pay Internet, 10 July' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Pay Internet, 10 June' }));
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
    expect(page().queryByRole('list', { name: 'Late' })).toBeNull();
  });

  it('lists a debt I owe, which is repaid from here', async () => {
    const { user } = await renderBills(payments, [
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

    expect(listed('Later')).toEqual(['Electricity', 'Rakoto', 'Internet']);
    expect(plain(screen.getByText(/to pay within 30 days/))).toMatch(/^About 300 000 Ar/);
    await user.click(screen.getByRole('button', { name: 'Repay Rakoto, 20 June' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Repayment: Rakoto' }));
    await user.click(dialog.getByRole('button', { name: 'Record repayment' }));

    await dialogClosed();
    expect(repaid).toMatchObject([{ accountId: 'a1', amount: 30_000, interest: 0 }]);
  });

  it('explains that a payment was already made elsewhere', async () => {
    const { user } = await renderBills();
    server.use(
      http.post(apiUrl('/scheduled-payments/:id/pay'), () =>
        apiError(409, 'SCHEDULED_PAYMENT_CHANGED', 'Changed'),
      ),
    );

    await user.click(screen.getByRole('button', { name: 'Pay Internet, 10 June' }));
    const dialog = within(await screen.findByRole('dialog'));
    await user.click(dialog.getByRole('button', { name: 'Record payment' }));

    expect(await dialog.findByRole('alert')).toHaveTextContent('already paid or changed');
  });

  it('adds a bill, offering only active expense categories', async () => {
    const { store, user } = await renderBills([]);

    await user.click(screen.getByRole('button', { name: 'Add bill' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Add bill' }));
    await user.click(dialog.getByRole('button', { name: 'Add bill' }));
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
    await user.click(dialog.getByRole('button', { name: 'Add bill' }));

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
    expect(listed('This week')).toEqual(['Rent']);
  });

  it('edits a payment, which keeps its archived category', async () => {
    const { store, user } = await renderBills();

    await user.click(screen.getByRole('button', { name: 'More for Internet, 10 June' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Edit' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Edit bill' }));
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
    const { user } = await renderBills();

    await user.click(screen.getByRole('button', { name: 'More for Insurance, 1 September' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Delete' }));
    const dialog = within(await screen.findByRole('alertdialog', { name: 'Delete Insurance?' }));
    await user.click(dialog.getByRole('button', { name: 'Delete' }));

    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(page().queryByRole('list', { name: 'After 30 days' })).toBeNull();
  });

  it('estimates the next 12 months, with the bills of each one', async () => {
    const { user } = await renderBills();

    await user.click(screen.getByRole('button', { name: '12 months' }));

    const months = within(screen.getByRole('list', { name: '12 months' })).getAllByRole('listitem');
    expect(months).toHaveLength(12);
    // 12 times 175 000, and the insurance once
    expect(plain(screen.getByRole('heading', { name: /to pay over 12 months$/ }))).toBe(
      'About 2 400 000 Ar to pay over 12 months',
    );
    expect(plain(months[0])).toBe('June 2025about 175 000 ArInternet, Electricity');
    expect(plain(months[3])).toBe('September 2025about 475 000 ArInsurance, Internet, Electricity');
    expect(page().queryByRole('list', { name: 'Late' })).toBeNull();
  });

  it('offers a retry when the payments fail to load', async () => {
    mockAppApi();
    server.use(
      http.get(apiUrl('/scheduled-payments'), () => apiError(500, 'INTERNAL', 'Database down')),
    );
    await renderApp('/bills');

    const retry = await screen.findByRole('button', { name: 'Try again' });
    mockScheduledPayments([]);
    await userEvent.setup().click(retry);

    expect(await screen.findByText(/^No bills planned yet/)).toBeInTheDocument();
  });
});

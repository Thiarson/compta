import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  apiError,
  apiUrl,
  mockAccounts,
  mockActivities,
  mockAppApi,
  mockBudget,
  mockDebts,
  mockProjects,
  mockScheduledPayments,
} from '@test/helpers/handlers';
import { renderApp } from '@test/helpers/render';
import { server } from '@test/helpers/server';
import {
  accounts,
  activities,
  categories,
  transactions,
  transfer,
  tx,
} from '@test/helpers/transactions';

const payment = {
  id: 'p1',
  name: 'Internet',
  amount: 20_000,
  isApproximate: false,
  repeat: 'once' as const,
  dueDate: '2025-06-20',
  dueDay: 20,
  categoryId: null,
  activityId: null,
};
const project = {
  id: 'j1',
  name: 'Laptop',
  kind: 'target' as const,
  amount: 50_000,
  targetDate: null,
  finishedOn: null,
  moves: [{ id: 'm1', amount: 30_000, date: '2025-06-01' }],
};
const debt = {
  id: 'd1',
  kind: 'borrowed' as const,
  name: 'Rakoto',
  amount: 5_000,
  date: '2025-05-01',
  accountId: null,
  activityId: null,
  dueDate: null,
  note: null,
  repayments: [],
};

async function renderHome(mockData: () => void = () => {}) {
  mockAppApi({ accounts, transactions, categories });
  mockData();
  await renderApp('/');
  await screen.findByRole('heading', { level: 1, name: /^In your accounts/ });
  return userEvent.setup();
}

const plain = (element: Element | null) => element?.textContent?.replace(/\s/g, ' ');
const title = () => plain(screen.getByRole('heading', { level: 1 }));
const region = (name: string) => screen.getByRole('region', { name });
const listed = (name: string) =>
  within(within(screen.getByRole('main')).getByRole('list', { name }))
    .getAllByRole('listitem')
    .map(plain);

beforeEach(() => {
  // "today" is Sunday 15 June 2025; only Date is faked so timers, MSW and queries keep working
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2025, 5, 15, 12, 0));
});
afterEach(() => vi.useRealTimers());

describe('Home', () => {
  it('says what the accounts hold, then what is free once savings and bills are put apart', async () => {
    await renderHome(() => {
      mockScheduledPayments([
        { ...payment, isApproximate: true },
        { ...payment, id: 'p2', name: 'Insurance', dueDate: '2025-08-01' },
      ]);
      mockProjects([project, { ...project, id: 'j2', finishedOn: '2025-06-02' }]);
    });

    expect(title()).toBe('In your accounts 106 499 Ar');
    expect(listed('Accounts')).toEqual(['Bank 99 999 Ar', 'Cash 6 500 Ar']);
    // minus 30 000 and 20 000
    expect(listed('Legend')).toEqual([
      'Free to spendabout 56 499 ArAfter savings and bills',
      'Savings goals30 000 Ar1 goal',
      'Bills within 30 daysabout 20 000 Ar1 bill',
    ]);
  });

  it('says how much is missing when more is promised than the accounts hold', async () => {
    await renderHome(() => mockScheduledPayments([{ ...payment, amount: 110_000 }]));

    expect(title()).toBe('In your accounts 106 499 Ar');
    expect(listed('Legend')[0]).toMatch(/^Missing for savings and bills3 501 Ar/);
  });

  it('says what is owed, which it does not take off', async () => {
    await renderHome(() => {
      mockProjects([project]);
      mockDebts([
        debt,
        { ...debt, id: 'd2', amount: 2_000, dueDate: '2025-12-01' },
        { ...debt, id: 'd3', amount: 900_000, dueDate: '2025-06-20' },
        { ...debt, id: 'd4', amount: 9_000, kind: 'lent' },
      ]);
    });

    expect(title()).toBe('In your accounts 106 499 Ar');
    expect(listed('Legend')[0]).toBe(
      'Free to spend76 499 ArAfter savings and bills. Debts not included.',
    );
    const link = screen.getByRole('link', { name: /^Debts to repay/ });
    expect(plain(link)).toBe('Debts to repay: 907 000 Ar');
    expect(plain(link.nextElementSibling)).toBe('900 000 Ar due within 30 days');
    expect(link).toHaveAttribute('href', '/bills');
  });

  it('counts transfers, debts and opening balances in the accounts', async () => {
    await renderHome(() =>
      server.use(
        http.get(apiUrl('/transactions'), () =>
          HttpResponse.json([
            ...transactions,
            { ...tx('o1', 'a1', 'income', -2000, '', '2025-06-01'), type: 'opening' },
            { ...tx('d1', 'a1', 'income', -800, 'Rakoto', '2025-06-10'), type: 'debt' },
            transfer('m1', 'a1', 'a2', 500),
          ]),
        ),
      ),
    );

    expect(title()).toBe('In your accounts 103 699 Ar');
    expect(listed('Accounts')).toEqual(['Bank 100 499 Ar', 'Cash 3 200 Ar']);
  });

  it('does not split the money of a single account', async () => {
    await renderHome(() => mockAccounts([accounts[0]]));

    await waitFor(() => expect(title()).toBe('In your accounts 6 500 Ar'));
    expect(within(screen.getByRole('main')).queryByRole('list', { name: 'Accounts' })).toBeNull();
  });

  it('lists the first five bills, late ones first', async () => {
    await renderHome(() =>
      mockScheduledPayments([
        payment,
        { ...payment, id: 'p2', name: 'Rent', dueDate: '2025-06-10' },
        { ...payment, id: 'p3', name: 'Water', dueDate: '2025-06-25' },
        { ...payment, id: 'p4', name: 'Phone', dueDate: '2025-06-28' },
        { ...payment, id: 'p5', name: 'School', dueDate: '2025-07-01' },
        { ...payment, id: 'p6', name: 'Gym', dueDate: '2025-07-02' },
      ]),
    );

    expect(listed('Coming up')).toEqual([
      'RentLate since 10 June20 000 ArPay',
      'InternetFriday 20 June20 000 ArPay',
      'WaterWednesday 25 June20 000 ArPay',
      'PhoneSaturday 28 June20 000 ArPay',
      'SchoolTuesday 1 July20 000 ArPay',
    ]);
  });

  it('pays a bill from here', async () => {
    const paid: unknown[] = [];
    const user = await renderHome(() => mockScheduledPayments([payment]));
    server.use(
      http.post(apiUrl('/scheduled-payments/p1/pay'), async ({ request }) => {
        paid.push(await request.json());
        mockScheduledPayments([]);
        return new HttpResponse(null, { status: 204 });
      }),
    );

    await user.click(screen.getByRole('button', { name: 'Pay Internet, 20 June' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Pay Internet' }));
    await user.click(dialog.getByRole('button', { name: 'Record payment' }));

    expect(await screen.findByText('Nothing to pay within 30 days.')).toBeInTheDocument();
    expect(paid).toMatchObject([{ accountId: 'a1', amount: 20_000, dueDate: '2025-06-20' }]);
  });

  it.each([
    [2_500, '500 Ar left to spend', ['Food500 Ar left']],
    [3_000, '0 Ar left to spend', []],
    [3_400, '400 Ar over budget', ['Food400 Ar over']],
  ])('compares %i spent with the budget of the month', async (amount, left, watched) => {
    await renderHome(() =>
      mockBudget(
        { month: '2025-06', income: 9_000, amounts: [{ categoryId: 'c1', amount: 3_000 }] },
        [{ id: 'e1', categoryId: 'c1', description: 'Rice', amount, date: '2025-06-02' }],
      ),
    );

    await waitFor(() => expect(plain(region('June budget'))).toContain(left));
    const list = within(region('June budget')).queryByRole('list');
    expect(list ? listed('Keep an eye on') : []).toEqual(watched);
  });

  it('shows the latest transactions', async () => {
    await renderHome();

    const rows = within(region('Latest transactions')).getAllByRole('rowheader');
    expect(rows.map((row) => row.firstChild?.textContent)).toEqual([
      'Salary',
      'Groceries',
      'Other account',
      'Bus',
    ]);
  });

  it('says so when nothing is planned', async () => {
    await renderHome();

    expect(screen.queryByRole('link', { name: /^Debts to repay/ })).toBeNull();
    expect(screen.getByText('Nothing to pay within 30 days.')).toBeInTheDocument();
    expect(await screen.findByText('No spending planned this month.')).toBeInTheDocument();
  });

  it('offers a retry when something fails to load', async () => {
    mockAppApi({ accounts, transactions });
    server.use(http.get(apiUrl('/projects'), () => apiError(500, 'INTERNAL', 'Database down')));
    await renderApp('/');
    const retry = await screen.findByRole('button', { name: 'Try again' });

    mockProjects([project]);
    await userEvent.setup().click(retry);

    await waitFor(() => expect(title()).toBe('In your accounts 106 499 Ar'));
  });
});

describe('Home without an account', () => {
  it('only offers to add one, which opens the real page', async () => {
    mockAppApi();
    server.use(
      http.post(apiUrl('/accounts'), () => {
        mockAccounts([accounts[0]]);
        return HttpResponse.json(accounts[0], { status: 201 });
      }),
    );
    await renderApp('/');
    const user = userEvent.setup();
    expect(await screen.findByText('No accounts yet')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add transaction' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Search' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Add account' }));
    const dialog = within(await screen.findByRole('dialog'));
    await user.type(dialog.getByLabelText('Account name'), 'Cash');
    await user.click(dialog.getByRole('button', { name: 'Create account' }));

    await waitFor(() => expect(title()).toBe('In your accounts 0 Ar'));
  });
});

describe('Home of a business', () => {
  const report = [
    { activityId: 'v1', categoryId: null, type: 'expense' as const, amount: 5_000 },
    { activityId: 'v1', categoryId: null, type: 'income' as const, amount: 3_000 },
    { activityId: 'v2', categoryId: null, type: 'income' as const, amount: 3_000 },
  ];
  const garden = [
    { ...tx('t1', 'a1', 'income', 3_000, 'Fruit', '2025-06-14'), activityId: 'v2' },
    { ...tx('t2', 'a1', 'expense', 5_000, 'Seeds', '2025-06-02'), activityId: 'v1' },
    tx('t3', 'a1', 'expense', 700, 'Phone', '2025-06-03'),
  ];

  const renderBusiness = () =>
    renderHome(() => {
      mockActivities(activities, report);
      server.use(http.get(apiUrl('/transactions'), () => HttpResponse.json(garden)));
    });
  const cells = (row: HTMLElement) => [...row.children].map(plain);

  it('adds the result of each activity to the rest, shared costs included', async () => {
    await renderBusiness();

    expect(title()).toBe('In your accounts −2 700 Ar');
    expect(region('Coming up')).toBeInTheDocument();
    expect(region('June budget')).toBeInTheDocument();
    // the garden already includes its orchard
    const results = await screen.findByRole('region', {
      name: 'Result of each activity this month',
    });
    const rows = within(results).getAllByRole('row').slice(1);
    expect(rows.map(cells)).toEqual([
      ['GardenCosts more than it earns', '', '3 000 Ar', '5 000 Ar', '−2 000 Ar'],
      ['Shared costs', '', '0 Ar', '700 Ar', '−700 Ar'],
      ['Total', '', '3 000 Ar', '5 700 Ar', '−2 700 Ar'],
    ]);
  });

  it('shows the income of the last days, and what is missing today', async () => {
    await renderBusiness();

    const week = await screen.findByRole('region', { name: 'Income, last 7 days' });
    const [header, row] = within(week).getAllByRole('row');
    expect(cells(header).slice(-2)).toEqual(['Sat 14', 'Today']);
    expect(cells(row).slice(-2)).toEqual(['3 000', 'none']);
    expect(screen.getByText('Nothing recorded today for Garden.')).toBeInTheDocument();
  });

  it('is not used when every activity is archived', async () => {
    await renderHome(() => mockActivities([activities[2]]));

    expect(screen.queryByRole('region', { name: /^Result of/ })).toBeNull();
  });
});

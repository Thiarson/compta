import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  apiError,
  apiUrl,
  createGate,
  mockAccounts,
  mockActivities,
  mockBudget,
  mockPlan,
  mockProjects,
  mockScheduledPayments,
  mockCategories,
  mockSession,
  verifiedUser,
} from '@test/helpers/handlers';
import { renderApp } from '@test/helpers/render';
import { server } from '@test/helpers/server';

import type {
  AddTransferBody,
  AllActivitiesResponse,
  AllTransactionResponse,
} from '@compta/contracts';

const accounts = [
  { id: 'a1', name: 'Cash', openingBalance: null },
  { id: 'a2', name: 'Bank', openingBalance: null },
];

const categories = [
  { id: 'c1', name: 'Food', type: 'expense' as const, isArchived: false },
  { id: 'c2', name: 'Salary bonus', type: 'income' as const, isArchived: false },
  { id: 'c3', name: 'Old bills', type: 'expense' as const, isArchived: true },
];

const activities = [
  { id: 'v1', parentId: null, name: 'Garden', isArchived: false },
  { id: 'v2', parentId: 'v1', name: 'Orchard', isArchived: false },
  { id: 'v3', parentId: null, name: 'Old shed', isArchived: true },
];

const tx = (
  id: string,
  accountId: string,
  type: 'income' | 'expense',
  amount: number,
  description: string,
  date: string,
): AllTransactionResponse[number] => ({
  id,
  accountId,
  categoryId: null,
  activityId: null,
  type,
  amount,
  description,
  date,
  createdAt: '2025-06-01T00:00:00.000Z',
});

const transfer = (
  id: string,
  accountId: string,
  toAccountId: string,
  amount: number,
): AllTransactionResponse[number] => ({
  ...tx(id, accountId, 'expense', amount, 'Transfer', '2025-06-15'),
  type: 'transfer',
  toAccountId,
});

const transactions = [
  tx('t1', 'a1', 'income', 10000, 'Salary', '2025-06-15'),
  tx('t2', 'a1', 'expense', 2500, 'Groceries', '2025-06-15'),
  tx('t3', 'a1', 'expense', 1000, 'Bus', '2025-06-10'),
  tx('t4', 'a2', 'income', 99999, 'Other account', '2025-06-15'),
];

function mockTransactionStore(
  initial: AllTransactionResponse,
  activities: AllActivitiesResponse = [],
) {
  mockCategories(categories);
  mockActivities(activities);
  mockPlan();
  const store = {
    list: initial,
    posted: [] as unknown[],
    put: [] as unknown[],
    deleted: [] as string[],
  };
  server.use(
    http.get(apiUrl('/transactions'), () => HttpResponse.json(store.list)),
    http.post(apiUrl('/transactions'), async ({ request }) => {
      const body = (await request.json()) as Omit<
        AllTransactionResponse[number],
        'id' | 'createdAt'
      >;
      store.posted.push(body);
      const created = { ...body, id: 't-new', createdAt: '2025-06-15T00:00:00.000Z' };
      store.list = [...store.list, created];
      return HttpResponse.json(created, { status: 201 });
    }),
    http.put(apiUrl('/transactions/:id'), async ({ params, request }) => {
      const body = (await request.json()) as Partial<AllTransactionResponse[number]>;
      store.put.push({ id: params.id, body });
      const updated = { ...store.list.find(({ id }) => id === params.id)!, ...body };
      store.list = store.list.map((item) => (item.id === params.id ? updated : item));
      return HttpResponse.json(updated);
    }),
    http.post(apiUrl('/transactions/transfers'), async ({ request }) => {
      const body = (await request.json()) as AddTransferBody;
      store.posted.push(body);
      const created = transfer('t-new', body.accountId, body.toAccountId, body.amount);
      store.list = [...store.list, created];
      return HttpResponse.json(created, { status: 201 });
    }),
    http.put(apiUrl('/transactions/transfers/:id'), async ({ params, request }) => {
      const body = (await request.json()) as AddTransferBody;
      store.put.push({ id: params.id, body });
      const updated = { ...store.list.find(({ id }) => id === params.id)!, ...body };
      store.list = store.list.map((item) => (item.id === params.id ? updated : item));
      return HttpResponse.json(updated);
    }),
    http.delete(apiUrl('/transactions/:id'), ({ params }) => {
      store.deleted.push(params.id as string);
      store.list = store.list.filter((transaction) => transaction.id !== params.id);
      return new HttpResponse(null, { status: 204 });
    }),
  );
  return store;
}

async function renderDashboard(
  initial = transactions,
  path = '/accounts/a1',
  activities: AllActivitiesResponse = [],
) {
  mockSession(verifiedUser);
  mockAccounts(accounts);
  const store = mockTransactionStore(initial, activities);
  const app = await renderApp(path);
  return { ...app, store, user: userEvent.setup() };
}

type User = ReturnType<typeof userEvent.setup>;

const group = (name: string) => within(screen.getByRole('group', { name }));
const choose = (user: User, groupName: string, option: string) =>
  user.click(group(groupName).getByRole('button', { name: option }));
const balances = () => screen.getByRole('region', { name: 'Balances' });
const figure = (name: string) => screen.getByText(name, { selector: 'dt' }).parentElement!;
// The list's rows, headings included, as their text; the calendar is a grid of its own.
const listRows = () =>
  within(screen.getByRole('table'))
    .getAllByRole('row')
    .slice(1)
    .map((row) => row.textContent?.replace(/\s/g, ' '));

beforeEach(() => {
  // "today" is 15 June 2025; only Date is faked so timers, MSW and queries keep working
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2025, 5, 15, 12, 0));
});
afterEach(() => vi.useRealTimers());

describe('Dashboard summary', () => {
  it('totals the active account only', async () => {
    await renderDashboard();

    // income 10 000, expense 2 500 + 1 000; the other account's 99 999 is excluded
    expect(await screen.findByText('6 500 Ar')).toBeInTheDocument();
    expect(screen.getByText('10 000 Ar')).toBeInTheDocument();
    expect(screen.getByText('3 500 Ar')).toBeInTheDocument();
  });

  it('shows the total of all accounts beside the current balance', async () => {
    await renderDashboard();
    await screen.findByText('Salary');

    // 6 500 in this account plus 99 999 in the other
    expect(balances()).toHaveTextContent('All accounts106 499 Ar');
    expect(balances()).toHaveTextContent('6 500 Ar');
  });

  it('leaves the total out when there is only one account', async () => {
    mockSession(verifiedUser);
    mockAccounts([accounts[0]]);
    mockTransactionStore(transactions);

    await renderApp('/accounts/a1');
    await screen.findByText('Salary');

    expect(balances()).toHaveTextContent('Current balance6 500 Ar');
    expect(screen.queryByText('All accounts')).toBeNull();
  });

  it('shows a negative balance as such', async () => {
    // dated another day, so only the balance card shows the amount
    await renderDashboard([tx('t1', 'a1', 'expense', 500, 'Coffee', '2025-06-10')]);

    await screen.findByText('Current balance');
    const current = within(balances()).getByText('Current balance').nextElementSibling;
    expect(current).toHaveTextContent('-500 Ar');
    expect(current).toHaveClass('text-destructive');
  });

  it('switches totals and list when another account is opened', async () => {
    const { router } = await renderDashboard();
    await screen.findByText('Salary');

    await router.navigate({ to: '/accounts/$accountId', params: { accountId: 'a2' } });

    expect(await screen.findByText('Other account')).toBeInTheDocument();
    expect(screen.queryByText('Salary')).toBeNull();
    expect(screen.getAllByText('99 999 Ar')).not.toHaveLength(0);
  });
});

describe('Dashboard loading and errors', () => {
  it('shows no balance until the transactions have loaded', async () => {
    const gate = createGate();
    mockSession(verifiedUser);
    mockAccounts(accounts);
    mockCategories();
    mockActivities();
    mockPlan();
    server.use(
      http.get(apiUrl('/transactions'), async () => {
        await gate.opened;
        return HttpResponse.json(transactions);
      }),
    );

    await renderApp('/accounts/a1');

    expect(screen.queryByText('Current balance')).not.toBeInTheDocument();
    gate.open();
    expect(await screen.findByText('Current balance')).toBeInTheDocument();
  });

  it('offers a retry instead of a zero balance when the transactions fail to load', async () => {
    mockSession(verifiedUser);
    mockAccounts(accounts);
    mockCategories();
    mockActivities();
    mockPlan();
    server.use(http.get(apiUrl('/transactions'), () => apiError(500, 'INTERNAL', 'Database down')));
    const user = userEvent.setup();
    await renderApp('/accounts/a1');
    expect(await screen.findByText("Couldn't load your data")).toBeInTheDocument();
    expect(screen.queryByText('Current balance')).not.toBeInTheDocument();

    server.use(http.get(apiUrl('/transactions'), () => HttpResponse.json(transactions)));
    await user.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByText('Current balance')).toBeInTheDocument();
  });
});

describe('Dashboard month view', () => {
  const earlier = [
    tx('t5', 'a1', 'expense', 700, 'May rent', '2025-05-31'),
    tx('t6', 'a1', 'income', 300, 'Old gift', '2024-12-01'),
  ];

  it("opens on this month, with the active account's transactions grouped by day", async () => {
    await renderDashboard([...transactions, ...earlier]);
    await screen.findByText('Salary');

    expect(listRows()).toEqual([
      'Sunday, June 15',
      expect.stringContaining('Salary–Uncategorized+10 000 Ar'),
      expect.stringContaining('Groceries–Uncategorized-2 500 Ar'),
      'Tuesday, June 10',
      expect.stringContaining('Bus–Uncategorized-1 000 Ar'),
    ]);
    expect(screen.getByText('3 transactions')).toBeInTheDocument();
  });

  it('limits income and expense to the month, but not the balance', async () => {
    const { user } = await renderDashboard([...transactions, ...earlier]);
    await screen.findByText('Salary');

    await user.click(screen.getByRole('button', { name: 'Previous month' }));

    expect(screen.getByText('May rent')).toBeInTheDocument();
    expect(screen.queryByText('Salary')).toBeNull();
    expect(figure('Income')).toHaveTextContent('0 Ar');
    expect(figure('Expense')).toHaveTextContent('700 Ar');
    expect(balances()).toHaveTextContent('6 100 Ar');
    expect(figure('Net')).toHaveTextContent('-700 Ar');
  });

  it('moves the calendar with the arrows, and returns to this month', async () => {
    const { user } = await renderDashboard();
    await screen.findByText('Salary');
    expect(screen.queryByRole('button', { name: 'This month' })).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Next month' }));

    expect(screen.getByText('No transactions recorded in this month.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /July 15th, 2025/ })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'This month' }));

    expect(screen.getByText('Salary')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /June 15th, 2025/ })).toBeInTheDocument();
  });

  it('keeps the calendar in step past the end of this year', async () => {
    const { user } = await renderDashboard();
    await screen.findByText('Salary');

    // June 2025 to January 2026
    for (let i = 0; i < 7; i++) {
      await user.click(screen.getByRole('button', { name: 'Next month' }));
    }

    expect(screen.getByRole('button', { name: /January 15th, 2026/ })).toBeInTheDocument();
  });

  it('filters the list by type, leaving the totals alone', async () => {
    const { user } = await renderDashboard();
    await screen.findByText('Salary');

    await choose(user, 'Transaction type', 'Expense');

    expect(screen.queryByText('Salary')).toBeNull();
    expect(screen.getByText('2 expenses')).toBeInTheDocument();
    expect(figure('Income')).toHaveTextContent('10 000 Ar');

    await choose(user, 'Transaction type', 'Expense');
    expect(screen.queryByText('Salary')).toBeNull();
  });

  it('says so when nothing was recorded this month', async () => {
    await renderDashboard([]);

    expect(await screen.findByText('No transactions recorded this month yet.')).toBeInTheDocument();
  });
});

describe('Dashboard other periods', () => {
  const older = [
    tx('t5', 'a1', 'expense', 700, 'May rent', '2025-05-31'),
    tx('t6', 'a1', 'income', 300, 'Old gift', '2024-12-01'),
  ];

  it('groups a year by month, dating each row', async () => {
    const { user } = await renderDashboard([...transactions, ...older]);
    await screen.findByText('Salary');

    await choose(user, 'Period', 'Year');

    expect(listRows()).toEqual([
      'June 2025',
      expect.stringContaining('SalaryJun 15'),
      expect.stringContaining('GroceriesJun 15'),
      expect.stringContaining('BusJun 10'),
      'May 2025',
      expect.stringContaining('May rentMay 31'),
    ]);

    await user.click(screen.getByRole('button', { name: 'Previous year' }));
    expect(listRows()).toEqual(['December 2024', expect.stringContaining('Old giftDec 1')]);
  });

  it('shows everything for all time, without arrows', async () => {
    const { user } = await renderDashboard([...transactions, ...older]);
    await screen.findByText('Salary');

    await choose(user, 'Period', 'All time');

    expect(screen.getByText('May rent')).toBeInTheDocument();
    expect(screen.getByText('Old gift')).toBeInTheDocument();
    expect(figure('Income')).toHaveTextContent('10 300 Ar');
    expect(screen.queryByText('Net', { selector: 'dt' })).toBeNull();
    expect(screen.queryByRole('button', { name: /^(Previous|Next) / })).toBeNull();
  });

  it('shows the day clicked in the calendar, and returns to today', async () => {
    const { user } = await renderDashboard();
    await screen.findByText('Salary');

    await user.click(screen.getByRole('button', { name: /June 10th, 2025/ }));

    expect(screen.getByText('Bus')).toBeInTheDocument();
    expect(screen.getAllByText('Tuesday, June 10')).not.toHaveLength(0);
    expect(figure('Expense')).toHaveTextContent('1 000 Ar');
    expect(figure('Net')).toHaveTextContent('-1 000 Ar');
    expect(screen.queryByText('Salary')).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Today' }));

    expect(screen.getByText('Salary')).toBeInTheDocument();
    expect(screen.queryByText('Bus')).toBeNull();
  });

  it('opens the day and period of the URL, and keeps them when switching account', async () => {
    const { user, router } = await renderDashboard(
      transactions,
      '/accounts/a1?date=2025-06-10&period=day',
    );
    expect(await screen.findByText('Bus')).toBeInTheDocument();
    expect(screen.queryByText('Salary')).toBeNull();

    await user.click(screen.getByRole('button', { name: /^Cash/ }));
    await user.click(await screen.findByRole('menuitem', { name: /^Bank/ }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/accounts/a2'));
    expect(router.state.location.search).toEqual({ date: '2025-06-10', period: 'day' });
  });

  it.each(['date=2025-02-31&period=week', 'date=nonsense', 'date=2025'])(
    'shows this month when the URL is invalid: %s',
    async (search) => {
      await renderDashboard(transactions, `/accounts/a1?${search}`);

      expect(await screen.findByText('Salary')).toBeInTheDocument();
      expect(screen.getByText('Bus')).toBeInTheDocument();
    },
  );

  it('opens today when its date is clicked in the month view', async () => {
    const { user } = await renderDashboard();
    await screen.findByText('Salary');

    await user.click(screen.getByRole('button', { name: /June 15th, 2025/ }));

    expect(screen.queryByText('Bus')).toBeNull();
    expect(figure('Net')).toHaveTextContent('+7 500 Ar');
  });

  it('lists income first, keeping the API order within each type', async () => {
    const { user } = await renderDashboard([
      tx('t1', 'a1', 'expense', 100, 'Bread', '2025-06-15'),
      tx('t2', 'a1', 'income', 200, 'Refund', '2025-06-15'),
      tx('t3', 'a1', 'expense', 300, 'Milk', '2025-06-15'),
      tx('t4', 'a1', 'income', 400, 'Bonus', '2025-06-15'),
    ]);
    await screen.findByText('Bread');

    await choose(user, 'Period', 'Day');

    const rows = within(screen.getByRole('table')).getAllByRole('row').slice(1);
    expect(rows.map((row) => within(row).getAllByRole('cell')[0]?.textContent)).toEqual([
      'Refund',
      'Bonus',
      'Bread',
      'Milk',
    ]);
  });

  it('says so when nothing of that type was recorded on the chosen day', async () => {
    const { user } = await renderDashboard();
    await screen.findByText('Salary');

    await user.click(screen.getByRole('button', { name: /June 11th, 2025/ }));
    expect(screen.getByText('No transactions recorded on this day.')).toBeInTheDocument();

    await choose(user, 'Transaction type', 'Income');
    expect(screen.getByText('No income recorded on this day.')).toBeInTheDocument();
  });
});

describe('Adding a transaction', () => {
  async function addExpense(
    user: ReturnType<typeof userEvent.setup>,
    amount: string,
    text: string,
  ) {
    await user.click(screen.getByRole('button', { name: 'Add transaction' }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText('Amount (Ar)'), amount);
    await user.type(within(dialog).getByLabelText('Description'), text);
    await user.click(within(dialog).getByRole('button', { name: 'Add transaction' }));
  }

  it('posts it for the active account and shows it in the list', async () => {
    const { user, store } = await renderDashboard();
    await screen.findByText('Salary');

    await addExpense(user, '700', 'Taxi');

    expect(await screen.findByText('Taxi')).toBeInTheDocument();
    expect(store.posted).toEqual([
      {
        accountId: 'a1',
        categoryId: null,
        activityId: null,
        type: 'expense',
        amount: 700,
        description: 'Taxi',
        date: '2025-06-15',
      },
    ]);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('dates it today when the month on screen includes today', async () => {
    const { user, store } = await renderDashboard();
    await screen.findByText('Salary');
    await user.click(screen.getByRole('button', { name: /June 10th, 2025/ }));
    await choose(user, 'Period', 'Month');

    await addExpense(user, '700', 'Taxi');

    expect(await screen.findByText('Taxi')).toBeInTheDocument();
    expect(store.posted).toEqual([expect.objectContaining({ date: '2025-06-15' })]);
  });

  it('dates it in the month on screen when that is another month', async () => {
    const { user, store } = await renderDashboard();
    await screen.findByText('Salary');
    await user.click(screen.getByRole('button', { name: 'Previous month' }));

    await addExpense(user, '700', 'Taxi');

    expect(await screen.findByText('Taxi')).toBeInTheDocument();
    expect(store.posted).toEqual([expect.objectContaining({ date: '2025-05-15' })]);
  });

  it('records it on the day selected in the calendar', async () => {
    const { user, store } = await renderDashboard();
    await screen.findByText('Salary');
    await user.click(screen.getByRole('button', { name: /June 10th, 2025/ }));

    await addExpense(user, '700', 'Taxi');

    expect(await screen.findByText('Taxi')).toBeInTheDocument();
    expect(store.posted).toEqual([expect.objectContaining({ date: '2025-06-10' })]);
  });

  it('shows the API message when saving fails', async () => {
    const { user } = await renderDashboard();
    await screen.findByText('Salary');
    server.use(
      http.post(apiUrl('/transactions'), () =>
        apiError(400, 'VALIDATION_ERROR', 'Amount is too large'),
      ),
    );

    await addExpense(user, '700', 'Taxi');

    expect(await screen.findByText('Amount is too large')).toBeInTheDocument();
  });
});

describe('Editing a transaction', () => {
  async function openEditDialog(user: User, description: string) {
    const row = (await screen.findByText(description)).closest('tr')!;
    await user.click(within(row).getByRole('button', { name: 'Edit transaction' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit transaction' });
    return {
      dialog,
      amount: within(dialog).getByLabelText('Amount (Ar)'),
      description: within(dialog).getByLabelText('Description'),
      save: within(dialog).getByRole('button', { name: 'Save changes' }),
    };
  }

  const closed = () => waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  const failWith = (message: string) =>
    server.use(http.put(apiUrl('/transactions/:id'), () => apiError(404, 'NOT_FOUND', message)));

  it('starts from the current values', async () => {
    const { user } = await renderDashboard();

    const form = await openEditDialog(user, 'Salary');

    expect(within(form.dialog).getByLabelText('Type')).toHaveTextContent(/income/i);
    expect(form.amount).toHaveValue(10000);
    expect(form.description).toHaveValue('Salary');
  });

  it('moves the transaction to another date', async () => {
    const { user } = await renderDashboard();

    const form = await openEditDialog(user, 'Bus');
    const date = within(form.dialog).getByLabelText('Date');
    await user.clear(date);
    await user.type(date, '2025-06-03');
    await user.click(form.save);

    await closed();
    expect(await screen.findByText('Tuesday, June 3')).toBeInTheDocument();
  });

  it('saves the changes, keeping the account and date, and shows them', async () => {
    const { user, store } = await renderDashboard();

    const form = await openEditDialog(user, 'Bus');
    await user.click(within(form.dialog).getByLabelText('Type'));
    await user.click(await screen.findByRole('option', { name: 'Income' }));
    await user.clear(form.amount);
    await user.type(form.amount, '1200');
    await user.clear(form.description);
    await user.type(form.description, '  Refund ');
    await user.click(form.save);

    await closed();
    expect(store.put).toEqual([
      {
        id: 't3',
        body: {
          accountId: 'a1',
          categoryId: null,
          activityId: null,
          type: 'income',
          amount: 1200,
          description: 'Refund',
          date: '2025-06-10',
        },
      },
    ]);
    expect(screen.getByText('Refund').closest('tr')).toHaveTextContent('+1 200 Ar');
    expect(screen.queryByText('Bus')).toBeNull();
    expect(figure('Income')).toHaveTextContent('11 200 Ar');
  });

  it('names it after its type when the description is cleared', async () => {
    const { user, store } = await renderDashboard();

    const form = await openEditDialog(user, 'Groceries');
    await user.clear(form.description);
    await user.click(form.save);

    await closed();
    expect(store.put).toEqual([
      { id: 't2', body: expect.objectContaining({ description: 'Expense' }) },
    ]);
  });

  it.each([
    ['an empty amount', 'amount', '', 'Amount must be greater than 0'],
    ['a 1-character description', 'description', 'a', 'Description must be at least 2 characters'],
  ] as const)('explains %s without saving', async (_name, field, value, message) => {
    const { user, store } = await renderDashboard();

    const form = await openEditDialog(user, 'Groceries');
    await user.clear(form[field]);
    if (value) await user.type(form[field], value);
    await user.click(form.save);

    expect(await within(form.dialog).findByText(message)).toBeInTheDocument();
    expect(form.save).toBeDisabled();
    expect(store.put).toEqual([]);
  });

  it('discards the changes on Cancel', async () => {
    const { user, store } = await renderDashboard();

    const form = await openEditDialog(user, 'Groceries');
    await user.type(form.description, ' and more');
    await user.click(within(form.dialog).getAllByRole('button', { name: 'Close' })[0]);
    await closed();

    expect((await openEditDialog(user, 'Groceries')).description).toHaveValue('Groceries');
    expect(store.put).toEqual([]);
  });

  it('keeps the dialog open with what was typed when saving fails', async () => {
    const { user } = await renderDashboard();
    failWith('Transaction not found');

    const form = await openEditDialog(user, 'Groceries');
    await user.type(form.description, ' and more');
    await user.click(form.save);

    expect(await within(form.dialog).findByText('Transaction not found')).toBeInTheDocument();
    expect(form.description).toHaveValue('Groceries and more');
  });

  it('does not carry a failure over to another transaction', async () => {
    const { user } = await renderDashboard();
    failWith('Transaction not found');
    const failed = await openEditDialog(user, 'Groceries');
    await user.click(failed.save);
    await within(failed.dialog).findByText('Transaction not found');
    await user.keyboard('{Escape}');
    await closed();

    const form = await openEditDialog(user, 'Salary');

    expect(within(form.dialog).queryByText('Transaction not found')).toBeNull();
    expect(form.description).toHaveValue('Salary');
  });

  it('leaves a newer dialog open when an abandoned save finishes', async () => {
    const gate = createGate();
    let answered = false;
    const { user, store } = await renderDashboard();
    server.use(
      http.put(apiUrl('/transactions/t2'), async () => {
        await gate.opened;
        answered = true;
        return HttpResponse.json(store.list[1]);
      }),
    );
    const slow = await openEditDialog(user, 'Groceries');
    await user.click(slow.save);
    expect(within(slow.dialog).getByRole('button', { name: 'Saving...' })).toBeDisabled();
    await user.keyboard('{Escape}');
    await closed();
    await openEditDialog(user, 'Salary');
    // renames t1 on the server, so the refetch after the save becomes visible
    store.list = store.list.map((item) =>
      item.id === 't1' ? { ...item, description: 'Refetched' } : item,
    );

    gate.open();

    expect(await screen.findByText('Refetched')).toBeInTheDocument();
    expect(answered).toBe(true);
    expect(screen.getByRole('dialog', { name: 'Edit transaction' })).toBeInTheDocument();
  });
});

describe('Transaction categories', () => {
  const categorized = [
    { ...tx('t1', 'a1', 'income', 10000, 'Salary', '2025-06-15'), categoryId: 'c2' },
    { ...tx('t2', 'a1', 'expense', 2500, 'Groceries', '2025-06-15'), categoryId: 'c1' },
    { ...tx('t3', 'a1', 'expense', 1000, 'Electricity', '2025-06-10'), categoryId: 'c3' },
    tx('t4', 'a1', 'expense', 500, 'Bus', '2025-06-10'),
  ];
  const rowOf = (description: string) => screen.getByText(description).closest('tr');
  const optionNames = async () =>
    within(await screen.findByRole('listbox'))
      .getAllByRole('option')
      .map((option) => option.textContent);

  async function openEditDialog(user: User, description: string) {
    await user.click(within(rowOf(description)!).getByRole('button', { name: 'Edit transaction' }));
    return within(await screen.findByRole('dialog', { name: 'Edit transaction' }));
  }

  it('names the category of each transaction, archived or not', async () => {
    await renderDashboard(categorized);
    await screen.findByText('Groceries');

    expect(rowOf('Groceries')).toHaveTextContent('Food');
    expect(rowOf('Electricity')).toHaveTextContent('Old bills');
    expect(rowOf('Bus')).toHaveTextContent('Uncategorized');
  });

  it('filters the list by category, or by the lack of one', async () => {
    const { user } = await renderDashboard(categorized);
    await screen.findByText('Groceries');
    const pick = async (name: string) => {
      await user.click(screen.getByRole('combobox', { name: 'Category' }));
      await user.click(await screen.findByRole('option', { name }));
    };

    await pick('Food');
    expect(listRows()).toEqual(['Sunday, June 15', expect.stringContaining('Groceries')]);
    expect(figure('Income')).toHaveTextContent('10 000 Ar');

    await pick('Uncategorized');
    expect(listRows()).toEqual(['Tuesday, June 10', expect.stringContaining('Bus')]);

    await pick('All categories');
    expect(screen.getByText('Salary')).toBeInTheDocument();
  });

  it('only offers the categories of the chosen type, and starts over when it changes', async () => {
    const { user } = await renderDashboard(categorized);
    await screen.findByText('Groceries');
    await user.click(screen.getByRole('combobox', { name: 'Category' }));
    await user.click(await screen.findByRole('option', { name: 'Food' }));

    await choose(user, 'Transaction type', 'Income');

    expect(screen.getByText('Salary')).toBeInTheDocument();
    await user.click(screen.getByRole('combobox', { name: 'Category' }));
    expect(await optionNames()).toEqual(['All categories', 'Uncategorized', 'Salary bonus']);
  });

  it('says so when no transaction has the chosen category', async () => {
    const { user } = await renderDashboard();
    await screen.findByText('Salary');

    await user.click(screen.getByRole('combobox', { name: 'Category' }));
    await user.click(await screen.findByRole('option', { name: 'Food' }));

    expect(screen.getByText('No matching transactions.')).toBeInTheDocument();
  });

  it('keeps an archived category when another field is edited', async () => {
    const { user, store } = await renderDashboard(categorized);
    await screen.findByText('Electricity');

    const dialog = await openEditDialog(user, 'Electricity');
    expect(dialog.getByLabelText('Category')).toHaveTextContent('Old bills (archived)');
    await user.click(dialog.getByRole('button', { name: 'Save changes' }));

    await waitFor(() => expect(store.put).toHaveLength(1));
    expect(store.put).toEqual([{ id: 't3', body: expect.objectContaining({ categoryId: 'c3' }) }]);
  });

  it('does not offer an archived category to other transactions', async () => {
    const { user } = await renderDashboard(categorized);
    await screen.findByText('Groceries');

    const dialog = await openEditDialog(user, 'Groceries');
    await user.click(dialog.getByLabelText('Category'));

    expect(await optionNames()).toEqual(['Uncategorized', 'Food']);
  });
});

describe('Transaction activities', () => {
  const assigned = [
    { ...tx('t1', 'a1', 'expense', 100, 'Seeds', '2025-06-15'), activityId: 'v1' },
    { ...tx('t2', 'a1', 'expense', 200, 'Ladder', '2025-06-15'), activityId: 'v2' },
    { ...tx('t3', 'a1', 'expense', 300, 'Paint', '2025-06-15'), activityId: 'v3' },
    tx('t4', 'a1', 'expense', 400, 'Lunch', '2025-06-15'),
  ];
  const rowOf = (description: string) => screen.getByText(description).closest('tr')!;
  const optionNames = async () =>
    within(await screen.findByRole('listbox'))
      .getAllByRole('option')
      .map((option) => option.textContent);

  async function renderAssigned() {
    const app = await renderDashboard(assigned, undefined, activities);
    await screen.findByText('Seeds');
    return app;
  }

  async function openEditDialog(user: User, description: string) {
    await user.click(within(rowOf(description)).getByRole('button', { name: 'Edit transaction' }));
    return within(await screen.findByRole('dialog', { name: 'Edit transaction' }));
  }

  it('stay hidden until an activity exists', async () => {
    const { user } = await renderDashboard();
    await screen.findByText('Salary');

    expect(screen.queryByRole('columnheader', { name: 'Activity' })).toBeNull();
    expect(screen.queryByRole('combobox', { name: 'Activity' })).toBeNull();
    const dialog = await openEditDialog(user, 'Salary');
    expect(dialog.queryByLabelText('Activity')).toBeNull();
  });

  it('names the activity of each transaction, archived or not', async () => {
    await renderAssigned();

    expect(screen.getAllByRole('columnheader').map((header) => header.textContent)).toEqual(
      expect.arrayContaining(['Description', 'Activity', 'Category', 'Amount', 'Actions']),
    );
    expect(rowOf('Ladder')).toHaveTextContent('Garden / Orchard');
    expect(rowOf('Paint')).toHaveTextContent('Old shed');
  });

  it('filters the list by activity, a parent including its children', async () => {
    const { user } = await renderAssigned();
    const pick = async (name: string) => {
      await user.click(screen.getByRole('combobox', { name: 'Activity' }));
      await user.click(await screen.findByRole('option', { name }));
      return listRows().slice(1);
    };

    expect(await pick('Garden')).toEqual([
      expect.stringContaining('Seeds'),
      expect.stringContaining('Ladder'),
    ]);
    expect(await pick('Garden / Orchard')).toEqual([expect.stringContaining('Ladder')]);
    expect(await pick('No activity')).toEqual([expect.stringContaining('Lunch')]);
    expect(await pick('All activities')).toHaveLength(4);
  });

  it('limits income and expense to the activity, but not the balance', async () => {
    const { user } = await renderDashboard(
      [
        { ...tx('t1', 'a1', 'income', 1000, 'Harvest', '2025-06-15'), activityId: 'v1' },
        { ...tx('t2', 'a1', 'expense', 300, 'Seeds', '2025-06-15'), activityId: 'v1' },
        tx('t3', 'a1', 'expense', 400, 'Lunch', '2025-06-15'),
      ],
      undefined,
      activities,
    );
    await screen.findByText('Harvest');
    const pick = async (name: string) => {
      await user.click(screen.getByRole('combobox', { name: 'Activity' }));
      await user.click(await screen.findByRole('option', { name }));
    };

    await pick('Garden');
    expect(figure('Income')).toHaveTextContent('1 000 Ar');
    expect(figure('Expense')).toHaveTextContent('300 Ar');
    expect(figure('Net')).toHaveTextContent('+700 Ar');
    expect(balances()).toHaveTextContent('Current balance300 Ar');

    await pick('No activity');
    expect(figure('Income')).toHaveTextContent('0 Ar');
    expect(figure('Expense')).toHaveTextContent('400 Ar');
  });

  it('shows a search result even if its activity was filtered out', async () => {
    const { user } = await renderAssigned();
    await user.click(screen.getByRole('combobox', { name: 'Activity' }));
    await user.click(await screen.findByRole('option', { name: 'No activity' }));

    await user.click(screen.getByRole('button', { name: 'Search' }));
    await user.type(await screen.findByLabelText('Search transactions'), 'seeds{Enter}');

    expect(await screen.findByRole('cell', { name: 'Seeds' })).toBeInTheDocument();
  });

  it('can be changed, without offering an archived one', async () => {
    const { user, store } = await renderAssigned();

    const dialog = await openEditDialog(user, 'Lunch');
    await user.click(dialog.getByLabelText('Activity'));
    expect(await optionNames()).toEqual(['No activity', 'Garden', 'Garden / Orchard']);
    await user.click(screen.getByRole('option', { name: 'Garden / Orchard' }));
    await user.click(dialog.getByRole('button', { name: 'Save changes' }));

    await waitFor(() => expect(store.put).toHaveLength(1));
    expect(store.put).toEqual([{ id: 't4', body: expect.objectContaining({ activityId: 'v2' }) }]);
  });

  it('keeps an archived activity when another field is edited', async () => {
    const { user, store } = await renderAssigned();

    const dialog = await openEditDialog(user, 'Paint');
    expect(dialog.getByLabelText('Activity')).toHaveTextContent('Old shed (archived)');
    await user.click(dialog.getByRole('button', { name: 'Save changes' }));

    await waitFor(() => expect(store.put).toHaveLength(1));
    expect(store.put).toEqual([{ id: 't3', body: expect.objectContaining({ activityId: 'v3' }) }]);
  });
});

describe('Dashboard money flow', () => {
  // Amounts and dates contain non-breaking and thin spaces.
  const column = (pattern: RegExp) =>
    screen.getByRole('button', { name: (name) => pattern.test(name.replace(/\s/g, ' ')) });

  it('shows what came in and out each week, then the balance', async () => {
    const { user } = await renderDashboard();
    await screen.findByText('Money flow');

    expect(column(/^June 8.*14: income 0 Ar, expense 1 000 Ar$/)).toBeInTheDocument();
    expect(column(/^June 15.*21: income 10 000 Ar, expense 2 500 Ar$/)).toBeInTheDocument();

    await choose(user, 'Money flow view', 'Balance');

    expect(column(/^June 8.*14: balance -1 000 Ar$/)).toBeInTheDocument();
    expect(column(/^June 15.*21: balance 6 500 Ar$/)).toBeInTheDocument();
    expect(column(/^June 22.*28: balance Not known yet$/)).toBeInTheDocument();
  });

  it('opens a year, then one of its months', async () => {
    const { user, router } = await renderDashboard([
      ...transactions,
      tx('t5', 'a1', 'income', 300, 'Old gift', '2024-12-01'),
    ]);
    await screen.findByText('Money flow');
    await choose(user, 'Period', 'All time');

    await user.click(column(/^2024: .* Open$/));
    expect(router.state.location.search).toEqual({ date: '2024-01-01', period: 'year' });

    await user.click(column(/^December 2024: .* Open$/));
    expect(router.state.location.search).toEqual({ date: '2024-12-01', period: 'month' });
    expect(screen.getByText('Old gift')).toBeInTheDocument();
  });

  it('is hidden for a single day', async () => {
    await renderDashboard(transactions, '/accounts/a1?date=2025-06-10&period=day');
    await screen.findByText('Bus');

    expect(screen.queryByText('Money flow')).toBeNull();
  });

  it('follows the activity, without a balance', async () => {
    const { user } = await renderDashboard(
      [
        { ...tx('t1', 'a1', 'expense', 100, 'Seeds', '2025-06-15'), activityId: 'v1' },
        tx('t2', 'a1', 'expense', 400, 'Lunch', '2025-06-15'),
      ],
      undefined,
      activities,
    );
    await screen.findByText('Seeds');

    await user.click(screen.getByRole('combobox', { name: 'Activity' }));
    await user.click(await screen.findByRole('option', { name: 'Garden' }));

    expect(column(/^June 15.*21: income 0 Ar, expense 100 Ar$/)).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Money flow view' })).toBeNull();
  });
});

describe('Dashboard plan', () => {
  const plan = () => screen.getByRole('region', { name: 'My plan' });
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

  async function renderPlan(mockData: () => void) {
    mockSession(verifiedUser);
    mockAccounts(accounts);
    mockTransactionStore(transactions);
    mockData();
    await renderApp('/accounts/a1');
    await within(await screen.findByRole('region', { name: 'My plan' })).findByText(
      'Available to spend',
    );
  }

  it('takes what is set aside and due soon off the money in every account', async () => {
    await renderPlan(() => {
      mockScheduledPayments([
        { ...payment, isApproximate: true },
        { ...payment, id: 'p2', name: 'Insurance', dueDate: '2025-08-01' },
      ]);
      mockProjects([project, { ...project, id: 'j2', finishedOn: '2025-06-02' }]);
    });

    // 106 499 in both accounts, minus 30 000 and 20 000
    expect(plan()).toHaveTextContent('Available to spend~ about 56 499 Ar');
    expect(plan()).toHaveTextContent('In your accounts106 499 Ar');
    expect(plan()).toHaveTextContent('Set aside-30 000 Ar');
    expect(plan()).toHaveTextContent('Due in 30 days~ about -20 000 Ar');
  });

  it('lists the first three payments, late ones first', async () => {
    await renderPlan(() =>
      mockScheduledPayments([
        payment,
        { ...payment, id: 'p2', name: 'Rent', dueDate: '2025-06-10' },
        { ...payment, id: 'p3', name: 'Water', dueDate: '2025-06-25' },
        { ...payment, id: 'p4', name: 'Phone', dueDate: '2025-06-28' },
      ]),
    );

    const items = within(plan()).getAllByRole('listitem');
    expect(items.map((item) => item.textContent?.replace(/\s/g, ' '))).toEqual([
      'Rent· Late20 000 Ar',
      'Internet· Jun 2020 000 Ar',
      'Water· Jun 2520 000 Ar',
    ]);
  });

  it.each([
    [2_500, 'Budget left this month500 Ar'],
    [3_400, 'Over budget400 Ar'],
  ])('compares %i spent with the budget of the month', async (amount, expected) => {
    await renderPlan(() =>
      mockBudget(
        { month: '2025-06', income: 9_000, amounts: [{ categoryId: 'c1', amount: 3_000 }] },
        [{ id: 'e1', categoryId: 'c1', description: 'Rice', amount, date: '2025-06-02' }],
      ),
    );

    expect(plan()).toHaveTextContent(expected);
  });

  it('says so when nothing is planned', async () => {
    await renderPlan(() => {});

    expect(plan()).toHaveTextContent('Set aside0 Ar');
    expect(plan()).toHaveTextContent('Nothing to pay in the next 30 days.');
    expect(plan()).toHaveTextContent('No spending planned this month.');
  });

  it('can fail and be retried without hiding the transactions', async () => {
    mockSession(verifiedUser);
    mockAccounts(accounts);
    mockTransactionStore(transactions);
    server.use(http.get(apiUrl('/projects'), () => apiError(500, 'INTERNAL', 'Database down')));
    await renderApp('/accounts/a1');
    const retry = await screen.findByRole('button', { name: 'Try again' });
    expect(screen.getByText('Salary')).toBeInTheDocument();

    mockProjects([project]);
    await userEvent.setup().click(retry);

    expect(await screen.findByText('Available to spend')).toBeInTheDocument();
  });
});

describe('Debts', () => {
  const repayment: AllTransactionResponse[number] = {
    ...tx('d1', 'a1', 'expense', -800, 'Rakoto', '2025-06-10'),
    type: 'debt',
    debtId: 'debt-1',
  };
  const interest: AllTransactionResponse[number] = {
    ...tx('d1', 'a1', 'expense', 200, 'Rakoto', '2025-06-10'),
    debtId: 'debt-1',
  };

  it('change the balance, but only the interest is an expense', async () => {
    await renderDashboard([...transactions, repayment, interest]);
    await screen.findByText('Salary');

    expect(screen.getAllByRole('row', { name: /Rakoto/ })).toHaveLength(2);
    expect(screen.getByRole('row', { name: /Rakoto.*Debt/ })).toHaveTextContent('-800 Ar');
    expect(balances()).toHaveTextContent('Current balance5 500 Ar');
    expect(figure('Expense')).toHaveTextContent('3 700 Ar');
  });

  it('can only be changed from the debts page', async () => {
    await renderDashboard([repayment, interest]);

    for (const row of await screen.findAllByRole('row', { name: /Rakoto/ })) {
      expect(within(row).queryByRole('button')).toBeNull();
    }
  });
});

describe('Transfers and opening balances', () => {
  const opening: AllTransactionResponse[number] = {
    ...tx('o1', 'a1', 'income', -2000, '', '2025-06-01'),
    type: 'opening',
    description: null,
  };
  const row = (name: RegExp) => screen.getByRole('row', { name });

  it('change the balances, but are neither income nor expense', async () => {
    await renderDashboard([...transactions, opening, transfer('m1', 'a1', 'a2', 500)]);
    await screen.findByText('Salary');

    // 6 500 without them; the transfer leaves the total alone
    expect(balances()).toHaveTextContent('Current balance4 000 Ar');
    expect(balances()).toHaveTextContent('All accounts104 499 Ar');
    expect(figure('Income')).toHaveTextContent('10 000 Ar');
    expect(figure('Expense')).toHaveTextContent('3 500 Ar');
  });

  it('are listed with their sign and the other account', async () => {
    await renderDashboard([
      opening,
      transfer('m1', 'a1', 'a2', 500),
      transfer('m2', 'a2', 'a1', 300),
      transfer('m3', 'a1', 'gone', 100),
    ]);
    await screen.findByText('Opening balance');

    expect(row(/Opening balance/)).toHaveTextContent('-2 000 Ar');
    expect(row(/To Bank/)).toHaveTextContent('-500 Ar');
    expect(row(/From Bank/)).toHaveTextContent('+300 Ar');
    expect(row(/To deleted account/)).toHaveTextContent('-100 Ar');
  });

  it('can only be edited or deleted when it is a transfer between existing accounts', async () => {
    await renderDashboard([
      opening,
      transfer('m1', 'a1', 'a2', 500),
      transfer('m3', 'a1', 'gone', 100),
    ]);
    await screen.findByText('Opening balance');

    const actions = (name: RegExp) => within(row(name)).queryAllByRole('button').length;
    expect(actions(/To Bank/)).toBe(2);
    expect(actions(/Opening balance/)).toBe(0);
    expect(actions(/To deleted account/)).toBe(0);
  });

  it('are left out when a type or "uncategorized" is chosen', async () => {
    const { user } = await renderDashboard([
      ...transactions,
      opening,
      transfer('m1', 'a1', 'a2', 500),
    ]);
    await screen.findByText('Opening balance');

    await choose(user, 'Transaction type', 'Expense');
    expect(screen.queryByText('Opening balance')).toBeNull();
    expect(screen.queryByText('Transfer')).toBeNull();

    await choose(user, 'Transaction type', 'All');
    await user.click(screen.getByRole('combobox', { name: 'Category' }));
    await user.click(await screen.findByRole('option', { name: 'Uncategorized' }));
    expect(screen.getByText('Salary')).toBeInTheDocument();
    expect(screen.queryByText('Opening balance')).toBeNull();
    expect(screen.queryByText('Transfer')).toBeNull();
  });

  it('records a transfer from the active account', async () => {
    const { user, store } = await renderDashboard([]);
    await user.click(await screen.findByRole('button', { name: 'Add transaction' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByLabelText('Type'));
    await user.click(await screen.findByRole('option', { name: 'Transfer' }));
    await user.type(within(dialog).getByLabelText('Amount (Ar)'), '800');
    await user.click(within(dialog).getByRole('button', { name: 'Add transaction' }));

    expect(await screen.findByRole('row', { name: /To Bank/ })).toHaveTextContent('-800 Ar');
    expect(store.posted).toEqual([
      expect.objectContaining({ accountId: 'a1', toAccountId: 'a2', amount: 800 }),
    ]);
  });

  it('edits a transfer, which cannot become an income or expense', async () => {
    const { user, store } = await renderDashboard([transfer('m1', 'a2', 'a1', 500)]);
    await screen.findByText('Transfer');
    await user.click(within(row(/From Bank/)).getByRole('button', { name: 'Edit transaction' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).queryByLabelText('Type')).toBeNull();
    expect(within(dialog).getByLabelText('From')).toHaveTextContent('Bank');

    const amount = within(dialog).getByLabelText('Amount (Ar)');
    await user.clear(amount);
    await user.type(amount, '650');
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(store.put).toEqual([
      {
        id: 'm1',
        body: {
          type: 'transfer',
          accountId: 'a2',
          toAccountId: 'a1',
          amount: 650,
          description: 'Transfer',
          date: '2025-06-15',
        },
      },
    ]);
    expect(row(/From Bank/)).toHaveTextContent('+650 Ar');
  });
});

describe('Deleting a transaction', () => {
  async function openDeleteDialog(user: ReturnType<typeof userEvent.setup>, description: string) {
    const row = (await screen.findByText(description)).closest('tr')!;
    await user.click(within(row).getByRole('button', { name: 'Delete transaction' }));
    return screen.findByRole('alertdialog');
  }

  it('removes it after confirmation', async () => {
    const { user, store } = await renderDashboard();

    const dialog = await openDeleteDialog(user, 'Groceries');
    expect(within(dialog).getByText(/“Groceries”/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));

    await waitFor(() => expect(screen.queryByText('Groceries')).toBeNull());
    expect(store.deleted).toEqual(['t2']);
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('keeps it when the user cancels', async () => {
    const { user, store } = await renderDashboard();

    const dialog = await openDeleteDialog(user, 'Groceries');
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));

    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(screen.getByText('Groceries')).toBeInTheDocument();
    expect(store.deleted).toEqual([]);
  });

  it('keeps the dialog open and explains when deleting fails', async () => {
    const { user } = await renderDashboard();
    server.use(
      http.delete(apiUrl('/transactions/t2'), () =>
        apiError(404, 'NOT_FOUND', 'Transaction not found'),
      ),
    );

    const dialog = await openDeleteDialog(user, 'Groceries');
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));

    expect(await within(dialog).findByText('Transaction not found')).toBeInTheDocument();
    expect(screen.getByText('Groceries')).toBeInTheDocument();
  });

  it('does not carry a failure over to another transaction', async () => {
    const { user } = await renderDashboard();
    server.use(
      http.delete(apiUrl('/transactions/t2'), () =>
        apiError(404, 'NOT_FOUND', 'Transaction not found'),
      ),
    );
    const failed = await openDeleteDialog(user, 'Groceries');
    await user.click(within(failed).getByRole('button', { name: 'Delete' }));
    await within(failed).findByText('Transaction not found');
    await user.click(within(failed).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());

    const dialog = await openDeleteDialog(user, 'Salary');

    expect(within(dialog).queryByText('Transaction not found')).toBeNull();
  });
});

describe('Searching transactions', () => {
  const older = tx('t5', 'a1', 'expense', 4200, 'Café with Sam', '2025-03-02');

  async function openSearch() {
    const app = await renderDashboard([...transactions, older]);
    await screen.findByText('Salary');
    await app.user.click(screen.getByRole('button', { name: 'Search' }));
    const dialog = await screen.findByRole('dialog', { name: 'Search in Cash' });
    const input = within(dialog).getByRole('combobox', { name: 'Search transactions' });
    return { ...app, dialog, input };
  }

  it('finds any day of the active account, ignoring case and accents', async () => {
    const { user, dialog, input } = await openSearch();
    expect(within(dialog).queryByRole('option')).toBeNull();

    await user.type(input, 'CAFE');

    expect(within(dialog).getByRole('option')).toHaveTextContent('Café with SamMar 2, 2025');
    expect(within(dialog).getByText('1 result')).toBeInTheDocument();
  });

  it('matches amounts, and leaves other accounts out', async () => {
    const { user, dialog, input } = await openSearch();

    await user.type(input, '4 200');
    expect(within(dialog).getByRole('option')).toHaveTextContent('Café with Sam');

    await user.clear(input);
    await user.type(input, 'Other account');
    expect(within(dialog).queryByRole('option')).toBeNull();
    expect(within(dialog).getByText('No matching transactions.')).toBeInTheDocument();
  });

  it('draws only the first 50 matches and says how many there are', async () => {
    const many = Array.from({ length: 1234 }, (_, i) =>
      tx(`m${i}`, 'a1', 'expense', 100, `Ticket ${i}`, '2025-01-05'),
    );
    const { user } = await renderDashboard([...transactions, ...many]);
    await screen.findByText('Salary');
    await user.click(screen.getByRole('button', { name: 'Search' }));
    const dialog = await screen.findByRole('dialog', { name: 'Search in Cash' });

    await user.type(within(dialog).getByRole('combobox'), 'ticket');

    expect(within(dialog).getAllByRole('option')).toHaveLength(50);
    expect(within(dialog).getByText('50 of 1,234 results')).toBeInTheDocument();
  });

  it('opens the day of the chosen result, with the calendar on that month', async () => {
    const { user, input } = await openSearch();

    await user.type(input, 'sam{Enter}');

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(group('Period').getByRole('button', { name: 'Day' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getAllByText('Sunday, March 2')).not.toHaveLength(0);
    expect(screen.getByRole('button', { name: /March 2nd, 2025/ })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Today' }));
    expect(screen.getByRole('button', { name: /June 15th, 2025/ })).toBeInTheDocument();
  });

  it('shows the chosen result even if its type was filtered out', async () => {
    const { user } = await renderDashboard([...transactions, older]);
    await screen.findByText('Salary');
    await choose(user, 'Transaction type', 'Income');
    await user.click(screen.getByRole('button', { name: 'Search' }));
    const dialog = await screen.findByRole('dialog', { name: 'Search in Cash' });

    await user.type(within(dialog).getByRole('combobox'), 'sam{Enter}');

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByRole('cell', { name: 'Café with Sam' })).toBeInTheDocument();
  });

  it('opens with Ctrl+K, empty again, and closes with Escape', async () => {
    const { user, input } = await openSearch();
    await user.type(input, 'sam');
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    await user.keyboard('{Control>}k{/Control}');

    expect(await screen.findByRole('combobox', { name: 'Search transactions' })).toHaveValue('');
  });

  it('does not open on top of another dialog', async () => {
    const { user } = await renderDashboard();
    await screen.findByText('Salary');
    await user.click(screen.getByRole('button', { name: 'Add transaction' }));
    await screen.findByRole('dialog');

    await user.keyboard('{Control>}k{/Control}');

    expect(screen.queryByRole('combobox', { name: 'Search transactions' })).toBeNull();
  });
});

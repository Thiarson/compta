import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  apiError,
  apiUrl,
  createGate,
  mockAccounts,
  mockSession,
  verifiedUser,
} from '@test/helpers/handlers';
import { renderApp } from '@test/helpers/render';
import { server } from '@test/helpers/server';

import type { AllTransactionResponse } from '@compta/contracts';

const accounts = [
  { id: 'a1', category: 'Cash' },
  { id: 'a2', category: 'Bank' },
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
  type,
  amount,
  description,
  date,
  createdAt: '2025-06-01T00:00:00.000Z',
});

const transactions = [
  tx('t1', 'a1', 'income', 10000, 'Salary', '2025-06-15'),
  tx('t2', 'a1', 'expense', 2500, 'Groceries', '2025-06-15'),
  tx('t3', 'a1', 'expense', 1000, 'Bus', '2025-06-10'),
  tx('t4', 'a2', 'income', 99999, 'Other account', '2025-06-15'),
];

// Serves a mutable transaction list and records what the page sends.
function mockTransactionStore(initial: AllTransactionResponse) {
  const store = { list: initial, posted: [] as unknown[], deleted: [] as string[] };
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
    http.delete(apiUrl('/transactions/:id'), ({ params }) => {
      store.deleted.push(params.id as string);
      store.list = store.list.filter((transaction) => transaction.id !== params.id);
      return new HttpResponse(null, { status: 204 });
    }),
  );
  return store;
}

async function renderDashboard(initial = transactions, path = '/accounts/a1') {
  mockSession(verifiedUser);
  mockAccounts(accounts);
  const store = mockTransactionStore(initial);
  const app = await renderApp(path);
  return { ...app, store, user: userEvent.setup() };
}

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

  const card = (title: string) => screen.getByText(title).closest<HTMLElement>('[data-slot=card]')!;

  it('shows the total of all accounts on its own card', async () => {
    await renderDashboard();
    await screen.findByText('Salary');

    // 6 500 in this account plus 99 999 in the other
    expect(card('All accounts')).toHaveTextContent('106 499 Ar');
    expect(card('Balance')).toHaveTextContent('6 500 Ar');
  });

  it('leaves the total out when there is only one account', async () => {
    mockSession(verifiedUser);
    mockAccounts([accounts[0]]);
    mockTransactionStore(transactions);

    await renderApp('/accounts/a1');

    expect(await screen.findByText('6 500 Ar')).toBeInTheDocument();
    expect(screen.queryByText('All accounts')).toBeNull();
  });

  it('shows a negative balance as such', async () => {
    // dated another day, so only the balance card shows the amount
    await renderDashboard([tx('t1', 'a1', 'expense', 500, 'Coffee', '2025-06-10')]);

    await screen.findByText('Balance');
    expect(within(card('Balance')).getByText('-500 Ar')).toHaveClass('text-destructive');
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
    server.use(
      http.get(apiUrl('/transactions'), async () => {
        await gate.opened;
        return HttpResponse.json(transactions);
      }),
    );

    await renderApp('/accounts/a1');

    expect(screen.queryByText('Balance')).not.toBeInTheDocument();
    gate.open();
    expect(await screen.findByText('Balance')).toBeInTheDocument();
  });

  it('offers a retry instead of a zero balance when the transactions fail to load', async () => {
    mockSession(verifiedUser);
    mockAccounts(accounts);
    server.use(http.get(apiUrl('/transactions'), () => apiError(500, 'INTERNAL', 'Database down')));
    const user = userEvent.setup();
    await renderApp('/accounts/a1');
    expect(await screen.findByText("Couldn't load your data")).toBeInTheDocument();
    expect(screen.queryByText('Balance')).not.toBeInTheDocument();

    server.use(http.get(apiUrl('/transactions'), () => HttpResponse.json(transactions)));
    await user.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByText('Balance')).toBeInTheDocument();
  });
});

describe('Dashboard day list', () => {
  it("lists today's transactions of the active account with signed amounts", async () => {
    await renderDashboard();

    expect(await screen.findByText('Salary')).toBeInTheDocument();
    expect(screen.getByText('+10 000 Ar')).toBeInTheDocument();
    expect(screen.getByText('Groceries')).toBeInTheDocument();
    expect(screen.getByText('-2 500 Ar')).toBeInTheDocument();
    expect(screen.getByText('Today')).toBeInTheDocument();
    // other day, other account
    expect(screen.queryByText('Bus')).toBeNull();
    expect(screen.queryByText('Other account')).toBeNull();
  });

  it('lists income first, keeping the API order within each type', async () => {
    await renderDashboard([
      tx('t1', 'a1', 'expense', 100, 'Bread', '2025-06-15'),
      tx('t2', 'a1', 'income', 200, 'Refund', '2025-06-15'),
      tx('t3', 'a1', 'expense', 300, 'Milk', '2025-06-15'),
      tx('t4', 'a1', 'income', 400, 'Bonus', '2025-06-15'),
    ]);
    await screen.findByText('Bread');

    // the calendar has rows too
    const [, ...rows] = within(screen.getByRole('table')).getAllByRole('row');

    expect(rows.map((row) => within(row).getAllByRole('cell')[1]?.textContent)).toEqual([
      'Refund',
      'Bonus',
      'Bread',
      'Milk',
    ]);
  });

  it('says so when nothing was recorded today', async () => {
    await renderDashboard([]);

    expect(await screen.findByText('No transactions recorded today yet.')).toBeInTheDocument();
  });

  it('shows another day from the calendar, and returns to today', async () => {
    const { user } = await renderDashboard();
    await screen.findByText('Salary');

    await user.click(screen.getByRole('button', { name: /June 10th, 2025/ }));

    expect(await screen.findByText('Bus')).toBeInTheDocument();
    expect(screen.getByText('Tuesday, June 10')).toBeInTheDocument();
    expect(screen.queryByText('Salary')).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Today' }));

    expect(await screen.findByText('Salary')).toBeInTheDocument();
    expect(screen.queryByText('Bus')).toBeNull();
  });

  it('says so when nothing was recorded on the chosen day', async () => {
    const { user } = await renderDashboard();
    await screen.findByText('Salary');

    await user.click(screen.getByRole('button', { name: /June 11th, 2025/ }));

    expect(await screen.findByText('No transactions recorded on this day.')).toBeInTheDocument();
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
      { accountId: 'a1', type: 'expense', amount: 700, description: 'Taxi', date: '2025-06-15' },
    ]);
    expect(screen.queryByRole('dialog')).toBeNull();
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
    expect(screen.getByText('Sunday, March 2')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /March 2nd, 2025/ })).toBeInTheDocument();

    // and "Today" brings the calendar back too
    await user.click(screen.getByRole('button', { name: 'Today' }));
    expect(screen.getByRole('button', { name: /June 15th, 2025/ })).toBeInTheDocument();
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

import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';

import {
  apiError,
  apiUrl,
  mockActivities,
  mockPlan,
  mockCategories,
  mockSession,
  mockTransactions,
  verifiedUser,
} from '@test/helpers/handlers';
import { renderApp } from '@test/helpers/render';
import { server } from '@test/helpers/server';

import type {
  AllAccountsResponse,
  AllTransactionResponse,
  CreateAccountBody,
} from '@compta/contracts';

const twoAccounts = [
  { id: 'a1', name: 'Cash', openingBalance: null },
  { id: 'a2', name: 'Bank', openingBalance: null },
];

const transaction = (
  accountId: string,
  type: 'income' | 'expense',
  amount: number,
): AllTransactionResponse[number] => ({
  id: `${accountId}-${type}`,
  accountId,
  categoryId: null,
  activityId: null,
  type,
  amount,
  description: null,
  date: '2025-06-15',
  createdAt: '2025-06-15T00:00:00.000Z',
});

function mockAccountStore(initial: AllAccountsResponse) {
  mockCategories();
  mockActivities();
  mockPlan();
  const store = {
    list: initial,
    posted: [] as unknown[],
    put: [] as unknown[],
    deleted: [] as string[],
  };
  server.use(
    http.get(apiUrl('/accounts'), () => HttpResponse.json(store.list)),
    http.post(apiUrl('/accounts'), async ({ request }) => {
      const body = (await request.json()) as CreateAccountBody;
      store.posted.push(body);
      const created = { id: 'a3', ...body };
      store.list = [...store.list, created];
      return HttpResponse.json(created, { status: 201 });
    }),
    http.put(apiUrl('/accounts/:id'), async ({ params, request }) => {
      const body = (await request.json()) as CreateAccountBody;
      store.put.push({ id: params.id, body });
      const updated = { id: params.id as string, ...body };
      store.list = store.list.map((account) => (account.id === params.id ? updated : account));
      return HttpResponse.json(updated);
    }),
    http.delete(apiUrl('/accounts/:id'), ({ params }) => {
      store.deleted.push(params.id as string);
      store.list = store.list.filter((account) => account.id !== params.id);
      return new HttpResponse(null, { status: 204 });
    }),
  );
  return store;
}

async function renderSwitcher(
  accounts: AllAccountsResponse = twoAccounts,
  transactions: AllTransactionResponse = [],
) {
  mockSession(verifiedUser);
  mockTransactions(transactions);
  const store = mockAccountStore(accounts);
  const app = await renderApp('/accounts/a1');
  const user = userEvent.setup();
  return { ...app, store, user };
}

async function openMenu(user: ReturnType<typeof userEvent.setup>, activeName: string) {
  await user.click(await screen.findByRole('button', { name: activeName }));
  return screen.findByRole('menu');
}

describe('AccountSwitcher', () => {
  it('shows the active account and lists all accounts', async () => {
    const { user } = await renderSwitcher();

    const menu = await openMenu(user, 'Cash');

    expect(within(menu).getByRole('menuitem', { name: /Cash/ })).toBeInTheDocument();
    expect(within(menu).getByRole('menuitem', { name: /Bank/ })).toBeInTheDocument();
  });

  it('shows the balance of each account and their total', async () => {
    const { user } = await renderSwitcher(twoAccounts, [
      transaction('a1', 'income', 10000),
      transaction('a2', 'expense', 2500),
    ]);

    const menu = await openMenu(user, 'Cash');

    expect(within(menu).getByRole('menuitem', { name: /Cash/ })).toHaveTextContent('10 000 Ar');
    expect(within(menu).getByRole('menuitem', { name: /Bank/ })).toHaveTextContent('-2 500 Ar');
    expect(within(menu).getByText('Total').parentElement).toHaveTextContent('7 500 Ar');
  });

  it('shows no amount while the transactions cannot be loaded', async () => {
    mockSession(verifiedUser);
    mockAccountStore(twoAccounts);
    server.use(http.get(apiUrl('/transactions'), () => apiError(500, 'INTERNAL', 'Database down')));
    await renderApp('/accounts/a1');

    const menu = await openMenu(userEvent.setup(), 'Cash');

    expect(within(menu).queryByText(/Ar$/)).toBeNull();
    expect(within(menu).queryByText('Total')).toBeNull();
  });

  it('opens the chosen account', async () => {
    const { user, router } = await renderSwitcher();

    const menu = await openMenu(user, 'Cash');
    await user.click(within(menu).getByRole('menuitem', { name: /Bank/ }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/accounts/a2'));
    expect(await screen.findByRole('button', { name: 'Bank' })).toBeInTheDocument();
  });

  it('does not offer deleting the only account', async () => {
    const { user } = await renderSwitcher([{ id: 'a1', name: 'Cash', openingBalance: null }]);

    const menu = await openMenu(user, 'Cash');

    expect(within(menu).queryByRole('button', { name: /Delete/ })).toBeNull();
  });
});

describe('Adding an account', () => {
  async function openAddDialog(user: ReturnType<typeof userEvent.setup>) {
    const menu = await openMenu(user, 'Cash');
    await user.click(within(menu).getByRole('menuitem', { name: /Add account/ }));
    return screen.findByRole('dialog');
  }

  it('creates the trimmed name, then opens the new account', async () => {
    const { user, store, router } = await renderSwitcher();

    const dialog = await openAddDialog(user);
    await user.type(within(dialog).getByLabelText('Account name'), '  Business  ');
    await user.click(within(dialog).getByRole('button', { name: 'Create account' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/accounts/a3'));
    expect(store.posted).toEqual([{ name: 'Business', openingBalance: null }]);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(await screen.findByRole('button', { name: 'Business' })).toBeInTheDocument();
  });

  it('starts with an empty name the next time it opens', async () => {
    const { user } = await renderSwitcher();
    const dialog = await openAddDialog(user);
    await user.type(within(dialog).getByLabelText('Account name'), 'Business');
    await user.click(within(dialog).getByRole('button', { name: 'Create account' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    const menu = await openMenu(user, 'Business');
    await user.click(within(menu).getByRole('menuitem', { name: /Add account/ }));

    expect(await screen.findByLabelText('Account name')).toHaveValue('');
  });

  it('flags a name that is too short only once the user tries to create it', async () => {
    const { user, store } = await renderSwitcher();

    const dialog = await openAddDialog(user);
    await user.type(within(dialog).getByLabelText('Account name'), 'a');
    await user.click(within(dialog).getByRole('heading', { name: 'Add account' }));
    expect(within(dialog).queryByRole('alert')).toBeNull();

    await user.click(within(dialog).getByRole('button', { name: 'Create account' }));

    expect(
      await within(dialog).findByText('Name must be at least 2 characters'),
    ).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Create account' })).toBeEnabled();
    expect(store.posted).toEqual([]);
  });

  it('clears the error as soon as the name becomes valid', async () => {
    const { user } = await renderSwitcher();
    const dialog = await openAddDialog(user);
    await user.click(within(dialog).getByRole('button', { name: 'Create account' }));
    expect(await within(dialog).findByRole('alert')).toBeInTheDocument();

    await user.type(within(dialog).getByLabelText('Account name'), 'Bank');

    expect(within(dialog).queryByRole('alert')).toBeNull();
  });

  it('rejects a blank name made only of spaces', async () => {
    const { user, store } = await renderSwitcher();

    const dialog = await openAddDialog(user);
    await user.type(within(dialog).getByLabelText('Account name'), '   ');
    await user.click(within(dialog).getByRole('button', { name: 'Create account' }));

    expect(
      await within(dialog).findByText('Name must be at least 2 characters'),
    ).toBeInTheDocument();
    expect(store.posted).toEqual([]);
  });

  it('keeps the dialog open and shows the API message when creating fails', async () => {
    const { user, router } = await renderSwitcher();
    server.use(
      http.post(apiUrl('/accounts'), () =>
        apiError(409, 'CONFLICT', 'An account with this name already exists'),
      ),
    );

    const dialog = await openAddDialog(user);
    await user.type(within(dialog).getByLabelText('Account name'), 'Bank');
    await user.click(within(dialog).getByRole('button', { name: 'Create account' }));

    expect(
      await within(dialog).findByText('An account with this name already exists'),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/accounts/a1');
  });
});

describe('Editing an account', () => {
  it('renames it without opening it, starting from its current name', async () => {
    const { user, store, router } = await renderSwitcher();

    const menu = await openMenu(user, 'Cash');
    await user.click(within(menu).getByRole('button', { name: 'Edit Bank' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit account' });
    const field = within(dialog).getByLabelText('Account name');
    expect(field).toHaveValue('Bank');
    await user.clear(field);
    await user.type(field, ' Savings ');
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(store.put).toEqual([{ id: 'a2', body: { name: 'Savings', openingBalance: null } }]);
    expect(router.state.location.pathname).toBe('/accounts/a1');
    const reopened = await openMenu(user, 'Cash');
    expect(within(reopened).getByRole('menuitem', { name: /Savings/ })).toBeInTheDocument();
  });
});

describe('Opening balance of an account', () => {
  const opening = { amount: -700, date: '2025-01-01' };

  async function openEditDialog(user: ReturnType<typeof userEvent.setup>, name: string) {
    const menu = await openMenu(user, 'Cash');
    await user.click(within(menu).getByRole('button', { name: `Edit ${name}` }));
    return screen.findByRole('dialog', { name: 'Edit account' });
  }

  it('is sent with its date when the account is created', async () => {
    const { user, store } = await renderSwitcher();
    const menu = await openMenu(user, 'Cash');
    await user.click(within(menu).getByRole('menuitem', { name: /Add account/ }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText('Account name'), 'Business');
    expect(within(dialog).queryByLabelText('Opening balance date')).toBeNull();

    await user.type(within(dialog).getByLabelText('Opening balance (Ar)'), '-5000');
    const date = within(dialog).getByLabelText('Opening balance date');
    await user.clear(date);
    await user.type(date, '2025-02-03');
    await user.click(within(dialog).getByRole('button', { name: 'Create account' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(store.posted).toEqual([
      { name: 'Business', openingBalance: { amount: -5000, date: '2025-02-03' } },
    ]);
  });

  it('starts from its current value, and is kept when only the name changes', async () => {
    const { user, store } = await renderSwitcher([
      twoAccounts[0],
      { id: 'a2', name: 'Bank', openingBalance: opening },
    ]);

    const dialog = await openEditDialog(user, 'Bank');
    expect(within(dialog).getByLabelText('Opening balance (Ar)')).toHaveValue(-700);
    expect(within(dialog).getByLabelText('Opening balance date')).toHaveValue('2025-01-01');
    await user.type(within(dialog).getByLabelText('Account name'), 's');
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(store.put).toEqual([{ id: 'a2', body: { name: 'Banks', openingBalance: opening } }]);
  });

  it.each(['0', ''])('is removed when set to "%s"', async (amount) => {
    const { user, store } = await renderSwitcher([
      { id: 'a1', name: 'Cash', openingBalance: opening },
    ]);

    const dialog = await openEditDialog(user, 'Cash');
    const field = within(dialog).getByLabelText('Opening balance (Ar)');
    await user.clear(field);
    if (amount) await user.type(field, amount);
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(store.put).toEqual([{ id: 'a1', body: { name: 'Cash', openingBalance: null } }]);
  });

  it.each(['1.5', '2147483648'])('refuses %s', async (amount) => {
    const { user, store } = await renderSwitcher();

    const dialog = await openEditDialog(user, 'Bank');
    await user.type(within(dialog).getByLabelText('Opening balance (Ar)'), amount);
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }));

    expect(
      await within(dialog).findByText('Opening balance must be a whole number, and not too large'),
    ).toBeInTheDocument();
    expect(store.put).toEqual([]);
  });

  it('needs a date', async () => {
    const { user, store } = await renderSwitcher([
      { id: 'a1', name: 'Cash', openingBalance: opening },
    ]);

    const dialog = await openEditDialog(user, 'Cash');
    await user.clear(within(dialog).getByLabelText('Opening balance date'));
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }));

    expect(await within(dialog).findByText('Enter a date')).toBeInTheDocument();
    expect(store.put).toEqual([]);
  });
});

describe('Deleting an account', () => {
  async function openDeleteDialog(user: ReturnType<typeof userEvent.setup>, name: string) {
    const menu = await openMenu(user, 'Cash');
    await user.click(within(menu).getByRole('button', { name: `Delete ${name}` }));
    return screen.findByRole('alertdialog');
  }

  it('needs the exact account name before it enables the button', async () => {
    const { user } = await renderSwitcher();

    const dialog = await openDeleteDialog(user, 'Bank');
    const confirm = within(dialog).getByRole('button', { name: 'Delete account' });
    expect(confirm).toBeDisabled();

    await user.type(within(dialog).getByLabelText(/to confirm/), 'bank');
    expect(confirm).toBeDisabled();

    await user.clear(within(dialog).getByLabelText(/to confirm/));
    await user.type(within(dialog).getByLabelText(/to confirm/), 'Bank');
    expect(confirm).toBeEnabled();
  });

  it('deletes another account and stays where it is', async () => {
    const { user, store, router } = await renderSwitcher();

    const dialog = await openDeleteDialog(user, 'Bank');
    await user.type(within(dialog).getByLabelText(/to confirm/), 'Bank');
    await user.click(within(dialog).getByRole('button', { name: 'Delete account' }));

    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(store.deleted).toEqual(['a2']);
    expect(router.state.location.pathname).toBe('/accounts/a1');
  });

  it('takes the deleted account out of the total', async () => {
    const accounts = [...twoAccounts, { id: 'a3', name: 'Savings', openingBalance: null }];
    const { user } = await renderSwitcher(accounts, [
      transaction('a1', 'income', 1000),
      transaction('a2', 'income', 5000),
    ]);
    const dialog = await openDeleteDialog(user, 'Bank');

    await user.type(within(dialog).getByLabelText(/to confirm/), 'Bank');
    await user.click(within(dialog).getByRole('button', { name: 'Delete account' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    const menu = await openMenu(user, 'Cash');

    expect(within(menu).getByText('Total').parentElement).toHaveTextContent('Total1 000 Ar');
  });

  it('moves to another account when the open one is deleted', async () => {
    const { user, store, router } = await renderSwitcher();

    const dialog = await openDeleteDialog(user, 'Cash');
    await user.type(within(dialog).getByLabelText(/to confirm/), 'Cash');
    await user.click(within(dialog).getByRole('button', { name: 'Delete account' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/accounts/a2'));
    expect(store.deleted).toEqual(['a1']);
    expect(await screen.findByRole('button', { name: 'Bank' })).toBeInTheDocument();
  });

  it('keeps the dialog open and shows the API message when deleting fails', async () => {
    const { user } = await renderSwitcher();
    server.use(
      http.delete(apiUrl('/accounts/a2'), () =>
        apiError(409, 'CONFLICT', 'Account is being modified'),
      ),
    );

    const dialog = await openDeleteDialog(user, 'Bank');
    await user.type(within(dialog).getByLabelText(/to confirm/), 'Bank');
    await user.click(within(dialog).getByRole('button', { name: 'Delete account' }));

    expect(await within(dialog).findByText('Account is being modified')).toBeInTheDocument();
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
  });

  it('closes without deleting on Cancel', async () => {
    const { user, store } = await renderSwitcher();

    const dialog = await openDeleteDialog(user, 'Bank');
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));

    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(store.deleted).toEqual([]);
  });
});

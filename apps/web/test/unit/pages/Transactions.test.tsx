import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { mockDownloads } from '@test/helpers/downloads';
import { apiError, apiUrl, createGate, mockAppApi, mockTransactions } from '@test/helpers/handlers';
import { renderApp } from '@test/helpers/render';
import { groupDigits } from '@/lib/utils';
import { server } from '@test/helpers/server';
import {
  activities,
  inCategory,
  renderWithTransactions,
  transactions,
  transfer,
  tx,
  type User,
} from '@test/helpers/transactions';

import type { AllActivitiesResponse, AllTransactionResponse } from '@compta/contracts';

const may = tx('t5', 'a1', 'expense', 700, 'May rent', '2025-05-31');

async function renderTransactions(
  initial?: AllTransactionResponse,
  search = '',
  withActivities: AllActivitiesResponse = [],
) {
  const app = await renderWithTransactions(`/transactions${search}`, {
    initial,
    activities: withActivities,
  });
  await screen.findByText('Money in');
  return app;
}

const plain = (element: Element | null) => element?.textContent?.replace(/\s/g, ' ');
const page = () => within(screen.getByRole('main'));
const figure = (name: string) => screen.getByText(name, { selector: 'dt' }).parentElement!;
const row = (name: string) =>
  screen.getByRole('rowheader', { name: new RegExp(`^${name}`) }).closest('tr')!;
const lines = (name: string) => screen.getByRole('button', { name: new RegExp(`lines, ${name}$`) });
// the first text only: the rest of the cell is for phones
const names = () =>
  screen.getAllByRole('rowheader').map((header) => header.firstChild?.textContent);
const chooseType = (user: User, name: string) =>
  user.click(
    within(screen.getByRole('group', { name: 'Transaction type' })).getByRole('button', { name }),
  );
async function pick(user: User, select: string, name: string) {
  await user.click(screen.getByRole('combobox', { name: select }));
  await user.click(await screen.findByRole('option', { name }));
}
async function openEditDialog(user: User, description: string) {
  await user.click(await screen.findByRole('button', { name: `Edit ${description}` }));
  const dialog = await screen.findByRole('dialog', { name: 'Edit transaction' });
  return {
    dialog,
    amount: within(dialog).getByLabelText('Amount'),
    description: within(dialog).getByLabelText('Description (optional)'),
    save: within(dialog).getByRole('button', { name: 'Save changes' }),
  };
}
const choices = (dialog: HTMLElement, group: string) =>
  within(within(dialog).getByRole('group', { name: group }))
    .getAllByRole('button')
    .map((button) => button.textContent);
const closed = () => waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

beforeEach(() => {
  // "today" is Sunday 15 June 2025; only Date is faked so timers, MSW and queries keep working
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2025, 5, 15, 12, 0));
});
afterEach(() => vi.useRealTimers());

describe('Transactions of a month', () => {
  it('are those of every account, the latest first, with their totals', async () => {
    await renderTransactions([may, ...transactions]);

    expect(names()).toEqual(['Salary', 'Groceries', 'Other account', 'Bus']);
    expect(row('Salary')).toHaveTextContent('Cash');
    expect(row('Other account')).toHaveTextContent('Bank');
    expect(figure('Money in')).toHaveTextContent('+109 999 Ar');
    expect(figure('Money out')).toHaveTextContent('−3 500 Ar');
    expect(figure('Difference')).toHaveTextContent('+106 499 Ar');
  });

  it('say their day, shown once', async () => {
    await renderTransactions();

    expect(row('Salary').querySelector('td')).toHaveTextContent(/^Sun 15 Jun$/);
    expect(row('Groceries').querySelector('td > .sr-only')).toHaveTextContent(/^Sun 15 Jun$/);
    expect(row('Bus').querySelector('td')).toHaveTextContent(/^Tue 10 Jun$/);
  });

  it('change with the arrows, and come back with one click', async () => {
    const { user, router } = await renderTransactions([may, ...transactions]);
    expect(screen.queryByRole('button', { name: 'This month' })).toBeNull();

    await user.click(page().getByRole('button', { name: 'Previous month' }));

    await waitFor(() => expect(names()).toEqual(['May rent']));
    expect(router.state.location.search).toEqual({ month: '2025-05' });
    expect(figure('Difference')).toHaveTextContent('−700 Ar');

    await user.click(screen.getByRole('button', { name: 'This month' }));
    await waitFor(() => expect(names()).toContain('Salary'));
  });

  it('are shown with the filters of the URL', async () => {
    await renderTransactions(
      [may, ...transactions],
      '?month=2025-05&type=expense&account=a1&category=none',
    );

    expect(names()).toEqual(['May rent']);
  });

  it.each(['?month=2025-13', '?month=nonsense&type=other', '?month=2025'])(
    'ignore an invalid URL: %s',
    async (search) => {
      await renderTransactions(undefined, search);

      expect(names()).toHaveLength(4);
    },
  );

  it('can be those of a year, or all of them', async () => {
    const { user, router } = await renderTransactions([
      ...transactions,
      may,
      { ...may, id: 't9', description: 'Old rent', date: '2024-05-02' },
    ]);
    const period = page().getByRole('group', { name: 'Period' });

    await user.click(within(period).getByRole('button', { name: 'Year' }));
    await waitFor(() => expect(names()).toHaveLength(5));
    expect(router.state.location.search).toEqual({ period: 'year' });
    await user.click(page().getByRole('button', { name: 'Previous year' }));
    await waitFor(() => expect(names()).toEqual(['Old rent']));

    await user.click(within(period).getByRole('button', { name: 'All time' }));
    await waitFor(() => expect(names()).toHaveLength(6));
    // another year is said
    expect(row('Old rent')).toHaveTextContent('Thu 2 May 2024');
  });

  it('can be those of a day, chosen with the arrows or the date', async () => {
    const { user, router } = await renderTransactions([may, ...transactions]);
    const period = page().getByRole('group', { name: 'Period' });

    await user.click(within(period).getByRole('button', { name: 'Day' }));
    await waitFor(() => expect(names()).not.toContain('Bus'));
    expect(names()).toContain('Salary');
    expect(page().getByLabelText('Date')).toHaveValue('2025-06-15');

    await user.click(page().getByRole('button', { name: 'Previous day' }));
    await waitFor(() => expect(page().getByLabelText('Date')).toHaveValue('2025-06-14'));

    fireEvent.change(page().getByLabelText('Date'), { target: { value: '0002-05-31' } });
    expect(router.state.location.search).toMatchObject({ day: '2025-06-14' });
    fireEvent.change(page().getByLabelText('Date'), { target: { value: '2025-05-31' } });
    await waitFor(() => expect(names()).toEqual(['May rent']));
    expect(router.state.location.search).toEqual({
      period: 'day',
      month: '2025-05',
      day: '2025-05-31',
    });

    await user.click(page().getByRole('button', { name: 'Today' }));
    await waitFor(() => expect(names()).toContain('Salary'));
  });

  it('ignore a day that does not exist', async () => {
    await renderTransactions(undefined, '?period=day&day=2025-02-31');

    expect(page().getByLabelText('Date')).toHaveValue('2025-06-15');
  });

  it('say so when nothing is recorded in the month', async () => {
    await renderTransactions([may]);

    expect(screen.getByText('Nothing recorded in this period.')).toBeInTheDocument();
  });

  it('say so when nothing is recorded at all', async () => {
    await renderTransactions([]);

    expect(screen.getByText('No transactions recorded yet.')).toBeInTheDocument();
    expect(figure('Difference')).toHaveTextContent(/^Difference0 Ar$/);
  });

  it('show whole days, then the earlier ones', async () => {
    const day = (date: string, count: number) =>
      Array.from({ length: count }, (_, i) =>
        tx(`${date}-${i}`, 'a1', 'expense', 100, `Ticket ${i}`, date),
      );
    const { user } = await renderTransactions([
      ...day('2025-06-14', 20),
      ...day('2025-06-13', 20),
      ...day('2025-06-12', 5),
    ]);
    expect(names()).toHaveLength(40);
    expect(figure('Money out')).toHaveTextContent('−4 500 Ar');

    await user.click(screen.getByRole('button', { name: 'Show earlier days' }));

    expect(names()).toHaveLength(45);
    expect(screen.queryByRole('button', { name: 'Show earlier days' })).toBeNull();
  });
});

describe('Loading the transactions', () => {
  it('shows no total before they have loaded', async () => {
    const gate = createGate();
    mockAppApi();
    server.use(
      http.get(apiUrl('/transactions'), async () => {
        await gate.opened;
        return HttpResponse.json(transactions);
      }),
    );
    await renderApp('/transactions');

    expect(await screen.findByRole('status', { name: 'Loading…' })).toBeInTheDocument();
    expect(screen.queryByText('Money in')).toBeNull();
    gate.open();
    expect(await screen.findByText('Money in')).toBeInTheDocument();
  });

  it('offers a retry instead of zeros when it fails', async () => {
    mockAppApi();
    server.use(http.get(apiUrl('/transactions'), () => apiError(500, 'INTERNAL', 'Database down')));
    await renderApp('/transactions');
    expect(await screen.findByText("Couldn't load your data")).toBeInTheDocument();
    expect(screen.queryByText('Money in')).toBeNull();

    mockTransactions(transactions);
    await userEvent.setup().click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByText('Money in')).toBeInTheDocument();
  });
});

const withFees = {
  ...tx('t1', 'a1', 'expense', 1200, 'Rabe', '2025-06-15'),
  lines: [
    { categoryId: null, amount: 1000, description: null },
    { categoryId: 'c1', amount: 200, description: 'Fees' },
  ],
};

describe('Filtering transactions', () => {
  const categorized = [
    inCategory(tx('t1', 'a1', 'income', 10000, 'Salary', '2025-06-15'), 'c2'),
    inCategory(tx('t2', 'a1', 'expense', 2500, 'Groceries', '2025-06-15'), 'c1'),
    inCategory(tx('t3', 'a2', 'expense', 1000, 'Electricity', '2025-06-10'), 'c3'),
    tx('t4', 'a1', 'expense', 500, 'Bus', '2025-06-10'),
    transfer('m1', 'a1', 'a2', 300),
  ];

  it('by type, totals included', async () => {
    const { user, router } = await renderTransactions(categorized);

    await chooseType(user, 'Expenses');
    await waitFor(() => expect(names()).toEqual(['Groceries', 'Electricity', 'Bus']));
    expect(figure('Money in')).toHaveTextContent('0 Ar');
    expect(figure('Money out')).toHaveTextContent('−4 000 Ar');

    await chooseType(user, 'Transfers');
    await waitFor(() => expect(names()).toEqual(['Transfer']));

    await chooseType(user, 'All');
    await waitFor(() => expect(names()).toHaveLength(5));
    expect(router.state.location.search).toEqual({});
  });

  it('says so when nothing matches, and clears them all but the month', async () => {
    const { user, router } = await renderTransactions(
      categorized,
      '?month=2025-06&type=income&account=a2',
    );
    expect(screen.getByText('No transactions match.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Clear filters' }));

    await waitFor(() => expect(names()).toHaveLength(5));
    expect(router.state.location.search).toEqual({ month: '2025-06' });
    expect(screen.queryByRole('button', { name: 'Clear filters' })).toBeNull();
  });

  it('by what is searched for, in this month then in all of them', async () => {
    const { user, router } = await renderTransactions([may, ...transactions]);
    const field = screen.getByRole('searchbox', { name: 'Search transactions' });

    await user.type(field, 'cash bus');
    await waitFor(() => expect(names()).toEqual(['Bus']));
    expect(figure('Money out')).toHaveTextContent('−1 000 Ar');

    await user.clear(field);
    await user.type(field, 'rent');
    await user.click(await screen.findByRole('button', { name: 'Search all time' }));
    await waitFor(() => expect(names()).toEqual(['May rent']));

    await user.click(screen.getByRole('button', { name: 'Clear filters' }));
    await waitFor(() => expect(field).toHaveValue(''));
    expect(router.state.location.search).toEqual({ period: 'all' });
  });

  it('by a number typed in the URL', async () => {
    await renderTransactions(undefined, '?q=25');

    expect(names()).toEqual(['Groceries']);
  });

  it('by account, a transfer counting for both', async () => {
    const { user } = await renderTransactions(categorized);

    await pick(user, 'Account', 'Bank');

    await waitFor(() => expect(names()).toEqual(['Transfer', 'Electricity']));
  });

  it('by category, counting only the lines that are in it', async () => {
    const { user } = await renderTransactions([withFees]);
    expect(row('Rabe')).toHaveTextContent('Uncategorized +1');
    expect(row('Rabe')).toHaveTextContent('−1 200 Ar');
    expect(lines('Rabe')).toHaveAttribute('aria-expanded', 'false');

    await pick(user, 'Category', 'Food');

    await waitFor(() => expect(figure('Money out')).toHaveTextContent('−200 Ar'));
    expect(names()).toHaveLength(1);
    expect(lines('Rabe')).toHaveAttribute('aria-expanded', 'true');

    await user.click(screen.getByRole('button', { name: 'Clear filters' }));
    await waitFor(() => expect(lines('Rabe')).toHaveAttribute('aria-expanded', 'false'));
  });

  it('shows the lines of a transaction on demand', async () => {
    const { user } = await renderTransactions([withFees, transactions[1]]);
    expect(screen.queryByText('Fees')).toBeNull();
    expect(screen.queryByRole('button', { name: /lines, Groceries/ })).toBeNull();

    await user.click(lines('Rabe'));
    const fees = screen.getByRole('cell', { name: /^Fees/ }).closest('tr');
    expect(fees).toHaveTextContent('Food');
    expect(fees).toHaveTextContent('200 Ar');
    const first = screen.getByRole('cell', { name: /^Line 1/ }).closest('tr');
    expect(first).toHaveTextContent('Uncategorized');
    expect(first).toHaveTextContent('1 000 Ar');

    await user.click(lines('Rabe'));
    expect(screen.queryByText('Fees')).toBeNull();
  });

  it('shows the lines that are searched for', async () => {
    await renderTransactions([withFees], '?q=fees');
    expect(lines('Rabe')).toHaveAttribute('aria-expanded', 'true');
  });

  it('by category, archived or not, or by the lack of one', async () => {
    const { user } = await renderTransactions(categorized);
    expect(row('Groceries')).toHaveTextContent('Food');
    expect(row('Electricity')).toHaveTextContent('Old bills');
    expect(row('Bus')).toHaveTextContent('Uncategorized');

    await pick(user, 'Category', 'Food');
    await waitFor(() => expect(names()).toEqual(['Groceries']));

    // a transfer has no category, but isn't uncategorized either
    await pick(user, 'Category', 'Uncategorized');
    await waitFor(() => expect(names()).toEqual(['Bus']));

    await pick(user, 'Category', 'All categories');
    await waitFor(() => expect(names()).toHaveLength(5));
  });

  it('by activity, a parent including its children', async () => {
    const { user } = await renderTransactions(
      [
        { ...tx('t1', 'a1', 'expense', 100, 'Seeds', '2025-06-15'), activityId: 'v1' },
        { ...tx('t2', 'a1', 'expense', 200, 'Ladder', '2025-06-15'), activityId: 'v2' },
        { ...tx('t3', 'a1', 'expense', 300, 'Paint', '2025-06-15'), activityId: 'v3' },
        tx('t4', 'a1', 'expense', 400, 'Lunch', '2025-06-15'),
      ],
      '',
      activities,
    );
    expect(row('Ladder')).toHaveTextContent('Garden / Orchard');
    expect(row('Paint')).toHaveTextContent('Old shed');

    await pick(user, 'Activity', 'Garden');
    await waitFor(() => expect(names()).toEqual(['Seeds', 'Ladder']));
    expect(figure('Money out')).toHaveTextContent('−300 Ar');

    await pick(user, 'Activity', 'No activity');
    await waitFor(() => expect(names()).toEqual(['Lunch']));

    await pick(user, 'Activity', 'All activities');
    await waitFor(() => expect(names()).toHaveLength(4));
  });

  it('says nothing of activities until one exists', async () => {
    const { user } = await renderTransactions();

    expect(screen.queryByRole('columnheader', { name: 'Activity' })).toBeNull();
    expect(screen.queryByRole('combobox', { name: 'Activity' })).toBeNull();
    const { dialog } = await openEditDialog(user, 'Salary');
    expect(within(dialog).queryByLabelText('Activity')).toBeNull();
  });
});

describe('Editing a transaction', () => {
  const failWith = (message: string) =>
    server.use(http.put(apiUrl('/transactions/:id'), () => apiError(404, 'NOT_FOUND', message)));

  it('starts from the current values', async () => {
    const { user } = await renderTransactions();

    const form = await openEditDialog(user, 'Salary');

    expect(within(form.dialog).getByRole('button', { name: 'Income' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(form.amount).toHaveValue(groupDigits('10000'));
    expect(form.description).toHaveValue('Salary');
  });

  it('moves the transaction to another date', async () => {
    const { user } = await renderTransactions();

    const form = await openEditDialog(user, 'Bus');
    const date = within(form.dialog).getByLabelText('Date', { selector: 'input' });
    await user.clear(date);
    await user.type(date, '2025-06-03');
    await user.click(form.save);

    await closed();
    await waitFor(() => expect(row('Bus')).toHaveTextContent('Tue 3 Jun'));
  });

  it('saves the changes, keeping the account and date, and shows them', async () => {
    const { user, store } = await renderTransactions();

    const form = await openEditDialog(user, 'Bus');
    await user.click(within(form.dialog).getByRole('button', { name: 'Income' }));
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
          activityId: null,
          type: 'income',
          lines: [{ categoryId: null, amount: 1200, description: null }],
          description: 'Refund',
          date: '2025-06-10',
        },
      },
    ]);
    expect(row('Refund')).toHaveTextContent('+1 200 Ar');
    expect(names()).not.toContain('Bus');
    expect(figure('Money in')).toHaveTextContent('+111 199 Ar');
  });

  it('names it after its type when the description is cleared', async () => {
    const { user, store } = await renderTransactions();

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
    const { user, store } = await renderTransactions();

    const form = await openEditDialog(user, 'Groceries');
    await user.clear(form[field]);
    if (value) await user.type(form[field], value);
    await user.click(form.save);

    expect(await within(form.dialog).findByText(message)).toBeInTheDocument();
    expect(form.save).toBeDisabled();
    expect(store.put).toEqual([]);
  });

  it('discards the changes on Cancel', async () => {
    const { user, store } = await renderTransactions();

    const form = await openEditDialog(user, 'Groceries');
    await user.type(form.description, ' and more');
    await user.click(within(form.dialog).getByRole('button', { name: 'Cancel' }));
    const question = await screen.findByRole('alertdialog', { name: 'Discard your changes?' });
    await user.click(within(question).getByRole('button', { name: 'Discard' }));
    await closed();

    expect((await openEditDialog(user, 'Groceries')).description).toHaveValue('Groceries');
    expect(store.put).toEqual([]);
  });

  it('keeps the dialog open with what was typed when saving fails', async () => {
    const { user } = await renderTransactions();
    failWith('Transaction not found');

    const form = await openEditDialog(user, 'Groceries');
    await user.type(form.description, ' and more');
    await user.click(form.save);

    expect(await within(form.dialog).findByText('Transaction not found')).toBeInTheDocument();
    expect(form.description).toHaveValue('Groceries and more');
  });

  it('does not carry a failure over to another transaction', async () => {
    const { user } = await renderTransactions();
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
    const { user, store } = await renderTransactions();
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

  it('changes and removes its lines', async () => {
    const { user, store } = await renderTransactions([withFees]);

    const form = await openEditDialog(user, 'Rabe');
    expect(form.amount).toHaveDisplayValue(/^1\s000$/);
    const line = within(within(form.dialog).getByRole('group', { name: 'Line 2' }));
    expect(line.getByLabelText('What it is for (optional)')).toHaveValue('Fees');
    await user.clear(line.getByLabelText('Amount (Ar)'));
    await user.type(line.getByLabelText('Amount (Ar)'), '300');
    await user.click(form.save);
    await closed();
    expect(row('Rabe')).toHaveTextContent('−1 300 Ar');

    const again = await openEditDialog(user, 'Rabe');
    await user.click(within(again.dialog).getByRole('button', { name: 'Remove line 2' }));
    await user.click(again.save);
    await closed();
    expect(store.put).toMatchObject([
      { body: { lines: [withFees.lines[0], { ...withFees.lines[1], amount: 300 }] } },
      { body: { lines: [withFees.lines[0]] } },
    ]);
  });

  it('keeps an archived category, without offering it to other transactions', async () => {
    const { user, store } = await renderTransactions([
      inCategory(transactions[1], 'c1'),
      inCategory(transactions[2], 'c3'),
    ]);

    const form = await openEditDialog(user, 'Bus');
    expect(choices(form.dialog, 'Category')).toEqual(['Food', 'Old bills (archived)']);
    expect(
      within(form.dialog).getByRole('button', { name: 'Old bills (archived)' }),
    ).toHaveAttribute('aria-pressed', 'true');
    await user.click(form.save);
    await closed();
    expect(store.put).toEqual([
      {
        id: 't3',
        body: expect.objectContaining({
          lines: [{ categoryId: 'c3', amount: 1000, description: null }],
        }),
      },
    ]);

    const other = await openEditDialog(user, 'Groceries');
    expect(choices(other.dialog, 'Category')).toEqual(['Food']);
  });

  it('keeps an archived activity, without offering it to other transactions', async () => {
    const { user, store } = await renderTransactions(
      [transactions[1], { ...transactions[2], activityId: 'v3' }],
      '',
      activities,
    );

    const form = await openEditDialog(user, 'Bus');
    expect(
      within(form.dialog).getByRole('button', { name: 'Old shed (archived)' }),
    ).toHaveAttribute('aria-pressed', 'true');
    await user.click(form.save);
    await closed();

    const other = await openEditDialog(user, 'Groceries');
    expect(choices(other.dialog, 'Activity')).toEqual(['Garden', 'Garden / Orchard']);
    await user.click(within(other.dialog).getByRole('button', { name: 'Garden / Orchard' }));
    await user.click(other.save);
    await closed();
    expect(store.put).toMatchObject([
      { id: 't3', body: { activityId: 'v3' } },
      { id: 't2', body: { activityId: 'v2' } },
    ]);
  });
});

describe('Debts, transfers and opening balances', () => {
  const repayment: AllTransactionResponse[number] = {
    ...tx('d1', 'a1', 'expense', -800, 'Rakoto', '2025-06-10'),
    type: 'debt',
    debtId: 'debt-1',
  };
  const interest: AllTransactionResponse[number] = {
    ...tx('d1', 'a1', 'expense', 200, 'Rakoto', '2025-06-10'),
    debtId: 'debt-1',
  };
  const opening: AllTransactionResponse[number] = {
    ...tx('o1', 'a1', 'income', -2000, '', '2025-06-01'),
    type: 'opening',
    description: null,
  };

  it('are neither income nor expense, unlike the interest', async () => {
    await renderTransactions([
      ...transactions,
      repayment,
      interest,
      opening,
      transfer('m1', 'a1', 'a2', 500),
    ]);

    expect(figure('Money in')).toHaveTextContent('+109 999 Ar');
    expect(figure('Money out')).toHaveTextContent('−3 700 Ar');
    const [debt, cost] = screen.getAllByRole('row', { name: /Rakoto/ });
    expect(debt).toHaveTextContent('Debt');
    expect(debt).toHaveTextContent('−800 Ar');
    expect(cost).toHaveTextContent('−200 Ar');
    expect(row('Opening balance')).toHaveTextContent('−2 000 Ar');
  });

  it('can be filtered to the debts, interest included', async () => {
    const { user } = await renderTransactions([...transactions, repayment, interest, opening]);

    await chooseType(user, 'Debts');

    await waitFor(() => expect(names()).toEqual(['Rakoto', 'Rakoto']));
  });

  it('name both accounts of a transfer, which has no sign', async () => {
    await renderTransactions([
      transfer('m1', 'a1', 'a2', 500),
      { ...transfer('m2', 'a2', 'gone', 300), description: 'Old move' },
    ]);

    expect(row('Transfer')).toHaveTextContent('Cash to Bank');
    expect(plain(row('Transfer'))).toMatch(/Bank500 Ar$/);
    expect(row('Old move')).toHaveTextContent('Bank to deleted account');
  });

  it('can only be changed here when it is a transfer between existing accounts', async () => {
    await renderTransactions([
      repayment,
      interest,
      opening,
      transfer('m1', 'a1', 'a2', 500),
      { ...transfer('m3', 'a1', 'gone', 100), description: 'Old move' },
    ]);

    expect(page().getAllByRole('button', { name: /^(Edit|Delete) / })).toHaveLength(2);
    expect(within(row('Transfer')).getAllByRole('button')).toHaveLength(2);
  });

  const fee = { categoryId: 'c1', amount: 200, description: 'Fees' };
  const moved = { ...transfer('m1', 'a1', 'a2', 1000), lines: [fee] };
  const transferFee: AllTransactionResponse[number] = {
    ...tx('m1', 'a1', 'expense', 200, 'Transfer', '2025-06-15'),
    lines: [fee],
    isTransferFee: true,
  };

  it('count the fees of a transfer as spent, in their category', async () => {
    const { user } = await renderTransactions([moved, transferFee]);
    expect(names()).toEqual(['Transfer', 'Transfer: Fees']);
    expect(row('Transfer: Fees')).toHaveTextContent('Food');
    expect(figure('Money out')).toHaveTextContent('−200 Ar');
    expect(within(row('Transfer: Fees')).queryByRole('button')).toBeNull();

    await chooseType(user, 'Transfers');
    await waitFor(() => expect(names()).toHaveLength(2));
    await chooseType(user, 'Expenses');
    await waitFor(() => expect(names()).toEqual(['Transfer: Fees']));
    await chooseType(user, 'All');
    await pick(user, 'Category', 'Food');
    await waitFor(() => expect(names()).toEqual(['Transfer: Fees']));
  });

  it('count several fees of a transfer, and list them on demand', async () => {
    const tip = { categoryId: null, amount: 50, description: 'Tip' };
    const { user } = await renderTransactions([
      { ...moved, lines: [fee, tip] },
      { ...transferFee, amount: 250, lines: [fee, tip] },
    ]);
    expect(names()).toEqual(['Transfer', 'Transfer: 2 fees']);
    expect(screen.getAllByRole('button', { name: /lines, / })).toHaveLength(1);

    await user.click(lines('Transfer: 2 fees'));
    expect(screen.getByRole('cell', { name: /^Tip/ })).toBeInTheDocument();
  });

  it('edits the fees of a transfer', async () => {
    const { user, store } = await renderTransactions([moved, transferFee]);

    const form = await openEditDialog(user, 'Transfer');
    expect(form.amount).toHaveDisplayValue(/^1\s000$/);
    const line = within(within(form.dialog).getByRole('group', { name: 'Line 2' }));
    await user.clear(line.getByLabelText('Amount (Ar)'));
    await user.type(line.getByLabelText('Amount (Ar)'), '300');
    await user.click(form.save);

    await closed();
    expect(store.put).toMatchObject([
      { id: 'm1', body: { amount: 1000, lines: [{ ...fee, amount: 300 }] } },
    ]);
  });

  it('edits a transfer, which cannot become an income or expense', async () => {
    const { user, store } = await renderTransactions([transfer('m1', 'a2', 'a1', 500)]);

    const form = await openEditDialog(user, 'Transfer');
    expect(within(form.dialog).queryByRole('button', { name: 'Income' })).toBeNull();
    expect(
      within(within(form.dialog).getByRole('group', { name: 'From' })).getByRole('button', {
        name: 'Bank',
      }),
    ).toHaveAttribute('aria-pressed', 'true');
    await user.clear(form.amount);
    await user.type(form.amount, '650');
    await user.click(form.save);

    await closed();
    expect(store.put).toEqual([
      {
        id: 'm1',
        body: {
          type: 'transfer',
          accountId: 'a2',
          toAccountId: 'a1',
          amount: 650,
          lines: [],
          description: 'Transfer',
          date: '2025-06-15',
        },
      },
    ]);
    expect(row('Transfer')).toHaveTextContent('650 Ar');
  });
});

describe('Deleting a transaction', () => {
  async function openDeleteDialog(user: User, description: string) {
    await user.click(screen.getByRole('button', { name: `Delete ${description}` }));
    return screen.findByRole('alertdialog');
  }

  it('removes it after confirmation', async () => {
    const { user, store } = await renderTransactions();

    const dialog = await openDeleteDialog(user, 'Groceries');
    expect(plain(within(dialog).getByText(/“Groceries”/))).toMatch(
      /^“Groceries”, 2 500 Ar, .*15.*\. This action cannot be undone\.$/,
    );
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));

    await waitFor(() => expect(names()).not.toContain('Groceries'));
    expect(store.deleted).toEqual(['t2']);
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('keeps it when the user cancels', async () => {
    const { user, store } = await renderTransactions();

    const dialog = await openDeleteDialog(user, 'Groceries');
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));

    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(names()).toContain('Groceries');
    expect(store.deleted).toEqual([]);
  });

  it('keeps the dialog open and explains when deleting fails', async () => {
    const { user } = await renderTransactions();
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
    const { user } = await renderTransactions();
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

describe('Exporting', () => {
  const exportWorkbook = (user: User) =>
    user.click(screen.getByRole('button', { name: 'Export all' }));

  it('downloads the workbook, showing progress until the file is saved', async () => {
    const { saved } = mockDownloads();
    const gate = createGate();
    const { user } = await renderTransactions();
    server.use(
      http.get(apiUrl('/export'), async () => {
        await gate.opened;
        return new HttpResponse('workbook');
      }),
    );

    await exportWorkbook(user);

    expect(await screen.findByText('Preparing export…')).toBeInTheDocument();
    gate.open();
    expect(await screen.findByText('Export downloaded')).toBeInTheDocument();
    expect(saved).toHaveLength(1);
  });

  it('is in a menu on a phone', async () => {
    vi.stubGlobal('innerWidth', 390);
    const { user } = await renderTransactions();

    await user.click(screen.getByRole('button', { name: 'More actions' }));

    expect(await screen.findByRole('menuitem', { name: 'Export all' })).toBeInTheDocument();
    vi.unstubAllGlobals();
  });

  it('explains why the export failed', async () => {
    const { saved } = mockDownloads();
    const { user } = await renderTransactions();
    server.use(
      http.get(apiUrl('/export'), () => apiError(429, 'TOO_MANY_REQUESTS', 'Too many exports')),
    );

    await exportWorkbook(user);

    expect(
      await screen.findByText('Too many requests. Please try again later.'),
    ).toBeInTheDocument();
    expect(saved).toEqual([]);
  });
});

import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { http } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  apiError,
  apiUrl,
  mockAccounts,
  mockActivities,
  mockBudget,
  mockCategories,
} from '@test/helpers/handlers';
import { server } from '@test/helpers/server';
import {
  accounts,
  activities,
  openAddPanel,
  renderWithTransactions,
  type User,
} from '@test/helpers/transactions';

import type { AllActivitiesResponse } from '@compta/contracts';

beforeEach(() => {
  // 01:30 on 15 June in UTC+3 is still 14 June in UTC
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2025, 5, 15, 1, 30));
});
afterEach(() => vi.useRealTimers());

async function setup({
  withActivities = [],
  mockData = () => {},
}: { withActivities?: AllActivitiesResponse; mockData?: () => void } = {}) {
  const app = await renderWithTransactions('/bills', { activities: withActivities });
  mockData();
  await app.queryClient.invalidateQueries();
  await screen.findByRole('heading', { name: 'To pay' });
  const panel = await openAddPanel(app.user);
  return { ...app, panel, amount: panel.getByLabelText('Amount') };
}

type Panel = Awaited<ReturnType<typeof openAddPanel>>;

const choose = (user: User, panel: Panel, group: string, name: string) =>
  user.click(within(panel.getByRole('group', { name: group })).getByRole('button', { name }));
const optionsOf = (panel: Panel, group: string) =>
  within(panel.getByRole('group', { name: group }))
    .getAllByRole('button')
    .map((button) => button.textContent);
const chosenIn = (panel: Panel, group: string) =>
  within(panel.getByRole('group', { name: group })).queryByRole('button', { pressed: true })
    ?.textContent;
const closed = () => waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
const plain = (element: Element | null) => element?.textContent?.replace(/\s/g, ' ');

describe('Adding a transaction', () => {
  it('records an expense of today from the first account, then closes', async () => {
    const { user, panel, amount, store } = await setup();
    await waitFor(() => expect(amount).toHaveFocus());
    expect(chosenIn(panel, 'Date')).toBe('Today');

    await user.type(amount, '2500');
    expect((amount as HTMLInputElement).value.replace(/\s/g, ' ')).toBe('2 500');
    await user.type(panel.getByLabelText('Description (optional)'), '  Groceries ');
    await user.click(panel.getByRole('button', { name: 'Add expense' }));

    await closed();
    expect(await screen.findByText('Expense added')).toBeInTheDocument();
    expect(store.posted).toEqual([
      {
        accountId: 'a1',
        activityId: null,
        type: 'expense',
        lines: [{ categoryId: null, amount: 2500, description: null }],
        description: 'Groceries',
        date: '2025-06-15',
      },
    ]);
  });

  it('records an income, in the chosen account and category', async () => {
    const { user, panel, amount, store } = await setup();

    await choose(user, panel, 'Transaction type', 'Income');
    expect(optionsOf(panel, 'Category')).toEqual(['Salary bonus']);
    await choose(user, panel, 'Category', 'Salary bonus');
    await choose(user, panel, 'Received in', 'Bank');
    await user.type(amount, '10000');
    await user.click(panel.getByRole('button', { name: 'Add income' }));

    await closed();
    // named after its category when it isn't described
    expect(store.posted).toMatchObject([
      {
        type: 'income',
        accountId: 'a2',
        lines: [{ categoryId: 'c2' }],
        description: 'Salary bonus',
      },
    ]);
  });

  it('forgets the category when the type changes', async () => {
    const { user, panel, amount, store } = await setup();
    await choose(user, panel, 'Category', 'Food');
    await choose(user, panel, 'Transaction type', 'Income');
    await user.type(amount, '100');
    await user.click(panel.getByRole('button', { name: 'Add income' }));

    await closed();
    expect(store.posted).toMatchObject([{ lines: [{ categoryId: null }], description: 'Income' }]);
  });

  it('records another date, picked from a calendar that opens at once, or today again', async () => {
    const { user, panel, amount, store } = await setup();
    const date = panel.getByLabelText('Date', { selector: 'input' }) as HTMLInputElement;
    date.showPicker = vi.fn();
    expect(date).toHaveValue('2025-06-15');

    await user.click(date);
    expect(date.showPicker).toHaveBeenCalledOnce();
    fireEvent.change(date, { target: { value: '2025-06-02' } });
    expect(chosenIn(panel, 'Date')).toBeUndefined();
    await user.type(amount, '100');
    await user.click(panel.getByRole('button', { name: 'Add another' }));
    await waitFor(() => expect(store.posted).toHaveLength(1));

    await choose(user, panel, 'Date', 'Today');
    expect(date).toHaveValue('2025-06-15');
    await user.type(amount, '200');
    await user.click(panel.getByRole('button', { name: 'Add expense' }));

    await closed();
    expect(store.posted).toMatchObject([
      { lines: [{ amount: 100 }], date: '2025-06-02' },
      { lines: [{ amount: 200 }], date: '2025-06-15' },
    ]);
  });

  it('asks for a date when there is none', async () => {
    const { user, panel, amount, store } = await setup();
    const date = panel.getByLabelText('Date', { selector: 'input' });

    fireEvent.change(date, { target: { value: '' } });
    await user.type(amount, '100');
    await user.click(panel.getByRole('button', { name: 'Add expense' }));

    expect(date).toHaveAccessibleDescription('Enter a date');
    expect(store.posted).toEqual([]);
  });

  it('adds several in a row, keeping what they often share', async () => {
    const { user, panel, amount, store } = await setup();
    await choose(user, panel, 'Category', 'Food');
    await user.type(amount, '100');
    await user.type(panel.getByLabelText('Description (optional)'), 'Bread');

    await user.click(panel.getByRole('button', { name: 'Add another' }));

    const added = within(await panel.findByRole('region', { name: 'Added just now' }));
    expect(added.getAllByRole('listitem').map(plain)).toEqual(['Food−100 Ar']);
    expect(amount).toHaveValue('');
    expect(amount).toHaveFocus();
    expect(panel.getByLabelText('Description (optional)')).toHaveValue('');
    expect(chosenIn(panel, 'Category')).toBe('Food');

    await user.type(amount, '200');
    await user.click(panel.getByRole('button', { name: 'Add expense' }));
    await closed();
    expect(store.posted).toMatchObject([
      { lines: [{ amount: 100, categoryId: 'c1' }], description: 'Bread' },
      { lines: [{ amount: 200, categoryId: 'c1' }], description: 'Food' },
    ]);
  });

  it('adds other amounts, such as fees, to the total', async () => {
    const { user, panel, amount, store } = await setup({
      mockData: () =>
        mockBudget({
          month: '2025-06',
          income: 9_000,
          amounts: [{ categoryId: 'c1', amount: 3_000 }],
        }),
    });
    await user.type(amount, '1000');
    await user.type(panel.getByLabelText('Description (optional)'), 'Rabe');
    await user.click(panel.getByRole('button', { name: 'Add a line' }));
    const line = within(panel.getByRole('group', { name: 'Line 2' }));
    await choose(user, panel, 'Category', 'Food');
    expect(line.getByRole('combobox', { name: 'Category' })).toHaveTextContent('Food');

    await user.click(panel.getByRole('button', { name: 'Add expense' }));
    expect(line.getByText('Amount must be greater than 0')).toBeInTheDocument();
    expect(store.posted).toEqual([]);

    await user.type(line.getByLabelText('Amount (Ar)'), '200');
    await user.type(line.getByLabelText('What it is for (optional)'), 'Fees');
    expect(plain(panel.getByText(/^Total/))).toBe('Total 1 200 Ar');
    expect(plain(await panel.findByText(/will be free/))).toBe(
      '105 299 Ar will be free to spend. Food budget: 1 800 Ar left.',
    );
    await user.click(panel.getByRole('button', { name: 'Add expense' }));

    await closed();
    expect(store.posted).toMatchObject([
      {
        description: 'Rabe',
        lines: [
          { categoryId: 'c1', amount: 1000, description: null },
          { categoryId: 'c1', amount: 200, description: 'Fees' },
        ],
      },
    ]);
  });

  it('starts empty each time it is opened', async () => {
    const { user, amount } = await setup();
    await user.type(amount, '2500');
    await user.keyboard('{Escape}');
    await user.click(await screen.findByRole('button', { name: 'Discard' }));
    await closed();

    expect((await openAddPanel(user)).getByLabelText('Amount')).toHaveValue('');
  });

  it('explains an empty amount and a description that is too short', async () => {
    const { user, panel, amount, store } = await setup();
    await user.type(panel.getByLabelText('Description (optional)'), ' a ');
    await user.click(panel.getByRole('button', { name: 'Add expense' }));

    expect(panel.getByText('Amount must be greater than 0')).toBeInTheDocument();
    expect(panel.getByText('Description must be at least 2 characters')).toBeInTheDocument();
    expect(amount).toBeInvalid();
    expect(panel.getByRole('button', { name: 'Add expense' })).toBeDisabled();
    expect(store.posted).toEqual([]);
  });

  it('offers to add categories when there are none', async () => {
    const { user, panel, router } = await setup({ mockData: () => mockCategories([]) });

    await user.click(await panel.findByRole('link', { name: 'Add categories' }));

    await closed();
    expect(router.state.location.href).toBe('/settings?tab=categories');
  });

  it('keeps the caret in place while the spaces move', async () => {
    const { user, amount } = await setup();
    const input = amount as HTMLInputElement;
    await user.type(input, '1234');

    // after the 1
    await user.type(input, '9', { initialSelectionStart: 1, initialSelectionEnd: 1 });

    expect(input.value.replace(/\s/g, ' ')).toBe('19 234');
    expect(input.selectionStart).toBe(2);
  });

  it('only takes digits, up to the largest amount', async () => {
    const { user, amount } = await setup();

    await user.type(amount, '-1.5');
    expect(amount).toHaveValue('15');

    await user.clear(amount);
    await user.type(amount, '99999999999');
    expect(amount).not.toHaveValue(expect.stringMatching(/^99\D999\D999\D999$/));
  });

  it('stays open and explains when saving fails', async () => {
    const { user, panel, amount } = await setup();
    server.use(
      http.post(apiUrl('/transactions'), () =>
        apiError(400, 'VALIDATION_ERROR', 'Amount is too large'),
      ),
    );

    await user.type(amount, '700');
    await user.click(panel.getByRole('button', { name: 'Add expense' }));

    expect(await panel.findByText('Amount is too large')).toBeInTheDocument();
    expect((amount as HTMLInputElement).value).toBe('700');
  });

  it('shows five categories, then the others', async () => {
    const { user, panel } = await setup({
      mockData: () =>
        server.use(
          http.get(apiUrl('/categories'), () =>
            Response.json(
              Array.from({ length: 7 }, (_, i) => ({
                id: `x${i}`,
                name: `Item ${i}`,
                type: 'expense',
                isArchived: false,
              })),
            ),
          ),
        ),
    });
    expect(optionsOf(panel, 'Category')).toHaveLength(5);

    await user.click(panel.getByRole('button', { name: 'All categories' }));

    expect(optionsOf(panel, 'Category')).toHaveLength(7);
  });
});

describe('What a transaction changes', () => {
  it('is said for the money free to spend and the budget', async () => {
    const { user, panel, amount } = await setup({
      mockData: () =>
        mockBudget({
          month: '2025-06',
          income: 9_000,
          amounts: [{ categoryId: 'c1', amount: 3_000 }],
        }),
    });

    await user.type(amount, '1000');
    // 106 499 in both accounts
    expect(plain(await panel.findByText(/will be free/))).toBe('105 499 Ar will be free to spend.');

    await choose(user, panel, 'Category', 'Food');
    expect(plain(panel.getByText(/will be free/))).toBe(
      '105 499 Ar will be free to spend. Food budget: 2 000 Ar left.',
    );

    await user.clear(amount);
    await user.type(amount, '200000');
    expect(plain(panel.getByText(/With this/))).toBe(
      'With this, 93 501 Ar will be missing for your savings and coming bills. Food budget: 197 000 Ar over.',
    );
  });

  it('is said for the result of an activity', async () => {
    const { user, panel, amount, store } = await setup({
      withActivities: activities,
      mockData: () =>
        mockActivities(activities, [
          { activityId: 'v1', categoryId: null, type: 'income', amount: 1000 },
        ]),
    });
    // a business records what comes in most
    expect(chosenIn(panel, 'Transaction type')).toBe('Income');
    expect(optionsOf(panel, 'Activity')).toEqual(['Garden', 'Garden / Orchard']);
    await user.type(amount, '500');
    expect(panel.getByText(/counts as a shared cost/)).toBeInTheDocument();

    await choose(user, panel, 'Activity', 'Garden');
    expect(plain(panel.getByText(/this month/))).toBe("Garden's result this month: 1 500 Ar.");

    // the activity stays when the type changes
    await choose(user, panel, 'Transaction type', 'Expense');
    await user.clear(amount);
    await user.type(amount, '1200');
    expect(plain(panel.getByText(/this month/))).toBe("Garden's result this month: −200 Ar.");
    await user.click(panel.getByRole('button', { name: 'Add expense' }));
    await closed();
    expect(store.posted).toMatchObject([{ type: 'expense', activityId: 'v1' }]);
  });
});

describe('Adding a transfer', () => {
  it('moves money from the first account to the chosen one', async () => {
    const { user, panel, amount, store } = await setup({
      mockData: () =>
        mockAccounts([...accounts, { id: 'a3', name: 'Savings', openingBalance: null }]),
    });
    await choose(user, panel, 'Transaction type', 'Transfer');
    expect(panel.queryByRole('group', { name: 'Category' })).toBeNull();
    expect(panel.getByText(/does not change what is free/)).toBeInTheDocument();
    expect(optionsOf(panel, 'To')).toEqual(['Bank', 'Savings']);

    await choose(user, panel, 'To', 'Savings');
    await user.type(amount, '2500');
    await user.click(panel.getByRole('button', { name: 'Add transfer' }));

    await closed();
    expect(store.posted).toEqual([
      {
        type: 'transfer',
        accountId: 'a1',
        toAccountId: 'a3',
        amount: 2500,
        lines: [],
        description: 'Transfer',
        date: '2025-06-15',
      },
    ]);
  });

  it('takes its fees on top, which are spent', async () => {
    const { user, panel, amount, store } = await setup();
    await choose(user, panel, 'Transaction type', 'Transfer');
    await user.type(amount, '1000');
    await user.click(panel.getByRole('button', { name: 'Add a line' }));
    const line = within(panel.getByRole('group', { name: 'Line 2' }));
    await user.type(line.getByLabelText('Amount (Ar)'), '200');
    await user.type(line.getByLabelText('What it is for (optional)'), 'Fees');

    expect(plain(panel.getByText(/^Total/))).toBe('Total 1 200 Ar');
    expect(plain(await panel.findByText(/will be free/))).toBe('106 299 Ar will be free to spend.');
    await user.click(panel.getByRole('button', { name: 'Add transfer' }));

    await closed();
    expect(store.posted).toMatchObject([
      {
        type: 'transfer',
        amount: 1000,
        lines: [{ categoryId: null, amount: 200, description: 'Fees' }],
      },
    ]);
  });

  it('swaps the accounts when "From" is set to the other one', async () => {
    const { user, panel, amount, store } = await setup();
    await choose(user, panel, 'Transaction type', 'Transfer');

    await choose(user, panel, 'From', 'Bank');
    expect(optionsOf(panel, 'To')).toEqual(['Cash']);
    await user.type(amount, '100');
    await user.click(panel.getByRole('button', { name: 'Add transfer' }));

    await closed();
    expect(store.posted).toMatchObject([{ accountId: 'a2', toAccountId: 'a1' }]);
  });

  it('is not offered with a single account', async () => {
    const { panel } = await setup({ mockData: () => mockAccounts([accounts[0]]) });

    expect(optionsOf(panel, 'Transaction type')).toEqual(['Expense', 'Income']);
    expect(panel.queryByRole('group', { name: 'Paid from' })).toBeNull();
  });
});

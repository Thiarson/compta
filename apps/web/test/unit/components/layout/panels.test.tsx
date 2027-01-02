import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { expectNoA11yViolations } from '@test/helpers/a11y';
import { mockScheduledPayments } from '@test/helpers/handlers';
import { renderWithTransactions, tx, type User } from '@test/helpers/transactions';

const payment = {
  id: 'p1',
  name: 'Internet',
  amount: 20_000,
  isApproximate: false,
  repeat: 'once' as const,
  dueDate: '2025-06-12',
  dueDay: 12,
  categoryId: null,
  activityId: null,
};

beforeEach(() => {
  // "today" is Sunday 15 June 2025; only Date is faked so timers, MSW and queries keep working
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2025, 5, 15, 12, 0));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const noDialog = () => waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
const question = () => screen.findByRole('alertdialog', { name: 'Discard your changes?' });

async function openEdit(user: User) {
  await user.click(await screen.findByRole('button', { name: 'Edit Bus' }));
  return within(await screen.findByRole('dialog', { name: 'Edit transaction' }));
}

async function openPay() {
  const app = await renderWithTransactions('/bills');
  mockScheduledPayments([payment]);
  await app.queryClient.invalidateQueries();
  await app.user.click(await screen.findByRole('button', { name: 'Pay Internet, 12 June' }));
  return { ...app, dialog: within(await screen.findByRole('dialog', { name: 'Pay Internet' })) };
}

describe('Unsaved changes', () => {
  it('are kept or discarded, as the user chooses', async () => {
    const { user } = await renderWithTransactions('/transactions');
    const edit = await openEdit(user);
    await user.type(edit.getByLabelText('Amount'), '5');

    await user.keyboard('{Escape}');
    await expectNoA11yViolations(await question());
    await user.click(screen.getByRole('button', { name: 'Keep editing' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(edit.getByLabelText('Amount')).toHaveDisplayValue(/^10\s005$/);

    await user.click(edit.getByRole('button', { name: 'Cancel' }));
    await user.click(within(await question()).getByRole('button', { name: 'Discard' }));
    await noDialog();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Edit Bus' })).toHaveFocus());
  });

  it('are not asked about once undone by hand', async () => {
    const { user } = await renderWithTransactions('/transactions');
    const edit = await openEdit(user);
    await user.type(edit.getByLabelText('Amount'), '5{Backspace}');

    await user.keyboard('{Escape}');

    await noDialog();
  });

  it('are asked about in a dialog, and when adding a transaction', async () => {
    const { user, dialog } = await openPay();
    await user.type(dialog.getByLabelText('Amount (Ar)'), '5');
    await user.keyboard('{Escape}');
    await user.click(within(await question()).getByRole('button', { name: 'Discard' }));
    await noDialog();

    await user.click(screen.getByRole('button', { name: 'Add transaction' }));
    const add = within(await screen.findByRole('dialog', { name: 'Add transaction' }));
    await user.type(add.getByLabelText('Amount'), '700');
    await user.keyboard('{Escape}');
    expect(await question()).toBeInTheDocument();
  });
});

describe('Back on a phone', () => {
  beforeEach(() => vi.stubGlobal('innerWidth', 390));
  const onPanelEntry = (router: { state: { location: { state: { isPanel?: boolean } } } }) =>
    waitFor(() => expect(router.state.location.state.isPanel).toBe(true));
  const offPanelEntry = (router: { state: { location: { state: { isPanel?: boolean } } } }) =>
    waitFor(() => expect(router.state.location.state.isPanel).toBeUndefined());

  it('closes the bottom sheet of a payment, and stays on the page', async () => {
    const { router } = await openPay();
    await expectNoA11yViolations(screen.getByRole('dialog'));
    await onPanelEntry(router);

    router.history.back();

    await noDialog();
    expect(router.state.location.pathname).toBe('/bills');
  });

  it('asks about unsaved changes, each time', async () => {
    const { user, router } = await renderWithTransactions('/transactions');
    const edit = await openEdit(user);
    await user.type(edit.getByLabelText('Amount'), '5');
    await onPanelEntry(router);

    router.history.back();
    await question();
    await onPanelEntry(router);
    // closes the question only
    router.history.back();
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(screen.getByRole('dialog', { name: 'Edit transaction' })).toBeInTheDocument();
    await onPanelEntry(router);

    router.history.back();
    await user.click(within(await question()).getByRole('button', { name: 'Discard' }));
    await noDialog();
    expect(router.state.location.pathname).toBe('/transactions');
  });

  it('leaves no step behind when a panel is closed another way', async () => {
    const { user, router } = await renderWithTransactions('/bills');
    await user.click(await screen.findByRole('button', { name: 'Menu' }));
    await onPanelEntry(router);
    await user.keyboard('{Escape}');
    await noDialog();
    await offPanelEntry(router);

    await user.click(screen.getByRole('button', { name: 'Menu' }));
    await onPanelEntry(router);
    await user.click(await screen.findByRole('link', { name: 'Settings' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/settings'));
    await noDialog();

    router.history.back();
    await waitFor(() => expect(router.state.location.pathname).toBe('/bills'));
    expect(router.state.location.state.isPanel).toBeUndefined();
  });

  it('closes a day opened from the calendar in one step', async () => {
    const { user, router } = await renderWithTransactions('/bills');
    await user.click(await screen.findByRole('button', { name: 'Calendar' }));
    await onPanelEntry(router);
    await user.click(await screen.findByRole('button', { name: '10 June, Recorded' }));
    await screen.findByRole('dialog', { name: 'Tuesday 10 June' });

    router.history.back();

    await noDialog();
    expect(router.state.location.search).toEqual({});
    expect(router.state.location.state.isPanel).toBeUndefined();
  });
});

it('shows the lines of a transaction of the day on demand', async () => {
  const split = {
    ...tx('t1', 'a1', 'expense', 1200, 'Rabe', '2025-06-10'),
    lines: [
      { categoryId: null, amount: 1000, description: null },
      { categoryId: 'c1', amount: 200, description: 'Fees' },
    ],
  };
  const { user } = await renderWithTransactions('/bills', { initial: [split] });
  await user.click(await screen.findByRole('button', { name: '10 June, Recorded' }));
  const day = within(await screen.findByRole('dialog', { name: 'Tuesday 10 June' }));
  const toggle = await day.findByRole('button', { name: '2 lines, Rabe' });
  expect(day.getByText('Uncategorized +1, Cash')).toBeInTheDocument();
  expect(day.queryByText('Fees')).toBeNull();

  await user.click(toggle);

  expect(day.getByText('Fees').closest('li')).toHaveTextContent('200 Ar');
});

it('adds no history step on a wide screen', async () => {
  const { user, router } = await renderWithTransactions('/transactions');
  await openEdit(user);

  expect(router.state.location.state.isPanel).toBeUndefined();
});

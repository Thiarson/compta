import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AddTransactionDialog } from '@/features/transaction/components/add-transaction-dialog';

afterEach(() => vi.useRealTimers());

const accounts = [
  { id: 'a1', name: 'Cash', openingBalance: null },
  { id: 'a2', name: 'Bank', openingBalance: null },
  { id: 'a3', name: 'Savings', openingBalance: null },
];

const categories = [
  { id: 'c1', name: 'Food', type: 'expense' as const, isArchived: false },
  { id: 'c2', name: 'Fares', type: 'income' as const, isArchived: false },
];

const activities = [
  { id: 'v1', parentId: null, name: 'Garden', fullName: 'Garden', isArchived: false },
];

function setup(props: Partial<React.ComponentProps<typeof AddTransactionDialog>> = {}) {
  const onSubmit = vi.fn();
  const onOpenChange = vi.fn();
  const dialog = (open: boolean) => (
    <AddTransactionDialog
      open={open}
      onOpenChange={onOpenChange}
      accounts={accounts}
      defaultAccountId="a1"
      onSubmit={onSubmit}
      defaultDate="2025-06-15"
      categories={categories}
      activities={activities}
      {...props}
    />
  );
  const utils = render(dialog(true));

  return {
    onSubmit,
    onOpenChange,
    user: userEvent.setup(),
    reopen: () => {
      utils.rerender(dialog(false));
      utils.rerender(dialog(true));
    },
  };
}

const amountField = () => screen.getByLabelText('Amount (Ar)');
const submit = () => screen.getByRole('button', { name: 'Add transaction' });

describe('AddTransactionDialog', () => {
  it('shows the default date, and records on the date chosen', async () => {
    const { user, onSubmit } = setup();
    const date = screen.getByLabelText('Date');
    expect(date).toHaveValue('2025-06-15');

    await user.type(amountField(), '2500');
    await user.clear(date);
    await user.type(date, '2025-06-02');
    await user.click(submit());

    expect(onSubmit).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ date: '2025-06-02' }),
    );
  });

  it('submits an expense for the active account on the default date, then closes', async () => {
    const { user, onSubmit, onOpenChange } = setup();

    await user.type(amountField(), '2500');
    await user.type(screen.getByLabelText('Description'), '  Groceries ');
    await user.click(submit());

    expect(onSubmit).toHaveBeenCalledExactlyOnceWith({
      accountId: 'a1',
      categoryId: null,
      activityId: null,
      type: 'expense',
      amount: 2500,
      description: 'Groceries',
      date: '2025-06-15',
    });
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('can record an income', async () => {
    const { user, onSubmit } = setup();

    await user.click(screen.getByLabelText('Type'));
    await user.click(await screen.findByRole('option', { name: 'Income' }));
    await user.type(amountField(), '10000');
    await user.click(submit());

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'income', amount: 10000 }),
    );
  });

  it('records the chosen category, forgetting it when the type changes', async () => {
    const { user, onSubmit } = setup();
    await user.type(amountField(), '100');
    await user.click(screen.getByLabelText('Category'));
    expect(screen.queryByRole('option', { name: 'Fares' })).toBeNull();
    await user.click(await screen.findByRole('option', { name: 'Food' }));

    await user.click(submit());
    expect(onSubmit).toHaveBeenLastCalledWith(expect.objectContaining({ categoryId: 'c1' }));

    await user.click(screen.getByLabelText('Type'));
    await user.click(await screen.findByRole('option', { name: 'Income' }));
    await user.click(submit());
    expect(onSubmit).toHaveBeenLastCalledWith(
      expect.objectContaining({ type: 'income', categoryId: null }),
    );
  });

  it('records the chosen activity, keeping it when the type changes', async () => {
    const { user, onSubmit } = setup();
    await user.type(amountField(), '100');
    await user.click(screen.getByLabelText('Activity'));
    await user.click(await screen.findByRole('option', { name: 'Garden' }));
    await user.click(screen.getByLabelText('Type'));
    await user.click(await screen.findByRole('option', { name: 'Income' }));

    await user.click(submit());

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'income', activityId: 'v1' }),
    );
  });

  it.each([
    ['expense', 'Expense'],
    ['income', 'Income'],
  ])('describes a %s as "%s" when no description is given', async (type, expected) => {
    const { user, onSubmit } = setup();

    if (type === 'income') {
      await user.click(screen.getByLabelText('Type'));
      await user.click(await screen.findByRole('option', { name: 'Income' }));
    }
    await user.type(amountField(), '100');
    await user.click(submit());

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ description: expected }));
  });

  // the input's native min/step constraints stop these before the custom message can show
  it.each(['0', '-5', '1.5'])('blocks submission of an amount of %s', async (amount) => {
    const { user, onSubmit, onOpenChange } = setup();

    await user.type(amountField(), amount);
    await user.click(submit());

    expect(onSubmit).not.toHaveBeenCalled();
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('explains an empty amount', async () => {
    const { user, onSubmit } = setup();

    await user.click(submit());

    expect(await screen.findByText('Amount must be greater than 0')).toBeInTheDocument();
    expect(amountField()).toHaveAttribute('aria-invalid', 'true');
    expect(submit()).toBeDisabled();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('rejects a single-character description, ignoring surrounding spaces', async () => {
    const { user, onSubmit, onOpenChange } = setup();

    await user.type(amountField(), '100');
    await user.type(screen.getByLabelText('Description'), ' a ');
    await user.click(submit());

    expect(
      await screen.findByText('Description must be at least 2 characters'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Description')).toHaveAttribute('aria-invalid', 'true');
    expect(onSubmit).not.toHaveBeenCalled();
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('starts empty each time it is reopened', async () => {
    const { user, reopen } = setup();
    await user.type(amountField(), '2500');
    await user.type(screen.getByLabelText('Description'), 'Groceries');
    await user.click(submit());

    reopen();

    expect(amountField()).toHaveValue(null);
    expect(screen.getByLabelText('Description')).toHaveValue('');
  });

  it('uses the date it is given each time it opens', async () => {
    const { user, onSubmit } = setup({ defaultDate: '2025-06-10' });

    await user.type(amountField(), '100');
    await user.click(submit());

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ date: '2025-06-10' }));
  });

  it("defaults to today's local date, even just after local midnight", async () => {
    // 01:30 on 15 June in UTC+3 is still 14 June in UTC
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2025, 5, 15, 1, 30));
    const { user, onSubmit } = setup({ defaultDate: undefined });

    await user.type(amountField(), '100');
    await user.click(submit());

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ date: '2025-06-15' }));
  });

  it('closes without submitting on Cancel', async () => {
    const { user, onSubmit, onOpenChange } = setup();

    await user.click(screen.getAllByRole('button', { name: 'Close' })[0]);

    // base-ui passes extra event details after the flag
    expect(onOpenChange.mock.calls[0][0]).toBe(false);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  describe('for a transfer', () => {
    async function setupTransfer() {
      const utils = setup();
      await utils.user.click(screen.getByLabelText('Type'));
      await utils.user.click(await screen.findByRole('option', { name: 'Transfer' }));
      return utils;
    }

    async function chooseAccount(
      user: ReturnType<typeof userEvent.setup>,
      side: string,
      name: string,
    ) {
      await user.click(screen.getByLabelText(side));
      await user.click(await screen.findByRole('option', { name }));
    }

    it('moves money from the active account to the chosen one', async () => {
      const { user, onSubmit } = await setupTransfer();
      expect(screen.queryByLabelText('Category')).toBeNull();
      expect(screen.queryByLabelText('Activity')).toBeNull();

      await chooseAccount(user, 'To', 'Savings');
      await user.type(amountField(), '2500');
      await user.click(submit());

      expect(onSubmit).toHaveBeenCalledExactlyOnceWith({
        type: 'transfer',
        accountId: 'a1',
        toAccountId: 'a3',
        amount: 2500,
        description: 'Transfer',
        date: '2025-06-15',
      });
    });

    it.each([
      ['From', 'Bank'],
      ['To', 'Cash'],
    ])('swaps the accounts when "%s" is set to the other one', async (side, name) => {
      const { user, onSubmit } = await setupTransfer();

      await chooseAccount(user, side, name);
      await user.type(amountField(), '100');
      await user.click(submit());

      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ accountId: 'a2', toAccountId: 'a1' }),
      );
    });

    it('is not offered with a single account', async () => {
      const { user } = setup({ accounts: [accounts[0]] });

      await user.click(screen.getByLabelText('Type'));

      expect(await screen.findByRole('option', { name: 'Income' })).toBeInTheDocument();
      expect(screen.queryByRole('option', { name: 'Transfer' })).toBeNull();
    });
  });
});

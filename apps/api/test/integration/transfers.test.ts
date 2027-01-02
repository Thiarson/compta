import { describe, expect, it } from 'vitest';
import { journalEntries } from '@compta/db';
import { setupTestApp } from '../helpers/app.js';
import { API, call, omit } from '../helpers/api.js';
import { registerUser } from '../helpers/auth.js';
import {
  buildTransactionPayload,
  buildTransferPayload,
  createAccount,
  createCategory,
  createTransaction,
  createTransfer,
  listAccounts,
} from '../helpers/data.js';
import { failWritesTo, findEntry, findLines } from '../helpers/db.js';

import type { AllTransactionResponse } from '@compta/contracts';

const NON_EXISTENT_ID = '00000000-0000-4000-8000-000000000000';

describe('transfers', () => {
  const ctx = setupTestApp();

  type Headers = Record<string, string>;
  const list = async (headers: Headers) =>
    (
      await call(ctx.app, { method: 'GET', url: `${API}/transactions`, headers })
    ).json() as AllTransactionResponse;
  const create = (headers: Headers, payload: object) =>
    call(ctx.app, { method: 'POST', url: `${API}/transactions/transfers`, headers, payload });
  const update = (headers: Headers, id: string, payload: object) =>
    call(ctx.app, { method: 'PUT', url: `${API}/transactions/transfers/${id}`, headers, payload });
  const remove = (headers: Headers, path: string) =>
    call(ctx.app, { method: 'DELETE', url: `${API}/${path}`, headers });

  async function aUser(username = 'alice') {
    const user = await registerUser(ctx.app, { username });
    const [cash] = await listAccounts(ctx.app, user.headers);
    const bank = await createAccount(ctx.app, user.headers, 'Bank');
    return { ...user, cash, bank };
  }

  async function aTransfer() {
    const alice = await aUser();
    const transfer = await createTransfer(ctx.app, alice.headers, alice.cash.id, alice.bank.id);
    return { alice, transfer };
  }

  it('is saved as one entry between the two accounts, and listed once', async () => {
    const { alice, transfer } = await aTransfer();

    expect(transfer).toEqual({
      id: expect.any(String),
      accountId: alice.cash.id,
      toAccountId: alice.bank.id,
      lines: [],
      activityId: null,
      type: 'transfer',
      amount: 1500,
      description: 'Savings',
      date: '2026-01-15',
      createdAt: expect.any(String),
    });
    expect(await list(alice.headers)).toEqual([transfer]);
    expect(await findLines(ctx.app, transfer.id)).toEqual(
      expect.arrayContaining([
        { key: null, accountId: alice.cash.id, activityId: null, amount: -1500 },
        { key: null, accountId: alice.bank.id, activityId: null, amount: 1500 },
      ]),
    );
  });

  it('can change every field, even swap its accounts', async () => {
    const { alice, transfer } = await aTransfer();
    const changes = buildTransferPayload(alice.bank.id, alice.cash.id, {
      amount: 700,
      description: 'Withdrawal',
      date: '2026-02-01',
    });

    const res = await update(alice.headers, transfer.id, changes);

    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ ...transfer, ...changes });
    expect(await list(alice.headers)).toEqual([res.json()]);
  });

  it('changes nothing when its new lines cannot be saved', async () => {
    const { alice, transfer } = await aTransfer();
    await failWritesTo(ctx.app, 'entry_lines', 'INSERT');

    const res = await update(
      alice.headers,
      transfer.id,
      buildTransferPayload(alice.cash.id, alice.bank.id, { amount: 1 }),
    );

    expect(res.statusCode).toBe(500);
    expect(await list(alice.headers)).toEqual([transfer]);
  });

  it('can be deleted', async () => {
    const { alice, transfer } = await aTransfer();

    expect((await remove(alice.headers, `transactions/${transfer.id}`)).statusCode).toBe(204);

    expect(await list(alice.headers)).toEqual([]);
  });

  it.each(['accountId', 'toAccountId', 'amount', 'lines', 'description', 'date'])(
    'rejects a missing %s',
    async (field) => {
      const alice = await aUser();

      const res = await create(
        alice.headers,
        omit(buildTransferPayload(alice.cash.id, alice.bank.id), field),
      );

      expect(res.statusCode).toBe(400);
      expect(res.json().code).toBe('VALIDATION_ERROR');
    },
  );

  it('refuses a transfer to the same account', async () => {
    const { alice, transfer } = await aTransfer();
    const payload = buildTransferPayload(alice.cash.id, alice.cash.id);

    for (const res of [
      await create(alice.headers, payload),
      await update(alice.headers, transfer.id, payload),
    ]) {
      expect(res.statusCode).toBe(400);
      expect(res.json().code).toBe('SAME_ACCOUNT');
    }
    expect(await list(alice.headers)).toEqual([transfer]);
  });

  it("refuses another user's account, a deleted one, a category and an unknown id", async () => {
    const alice = await aUser();
    const bob = await aUser('bob');
    const deleted = await createAccount(ctx.app, alice.headers);
    await remove(alice.headers, `accounts/${deleted.id}`);
    const category = await createCategory(ctx.app, alice.headers);

    for (const id of [bob.cash.id, deleted.id, category.id, NON_EXISTENT_ID]) {
      for (const payload of [
        buildTransferPayload(alice.cash.id, id),
        buildTransferPayload(id, alice.cash.id),
      ]) {
        const res = await create(alice.headers, payload);

        expect(res.statusCode).toBe(404);
        expect(res.json().code).toBe('ACCOUNT_NOT_FOUND');
      }
    }
    expect(await ctx.app.db.select().from(journalEntries)).toHaveLength(0);
  });

  it("answers 404 for another user's transfer and leaves it intact", async () => {
    const { alice, transfer } = await aTransfer();
    const bob = await aUser('bob');

    const res = await update(
      bob.headers,
      transfer.id,
      buildTransferPayload(bob.cash.id, bob.bank.id),
    );

    expect(res.statusCode).toBe(404);
    expect((await remove(bob.headers, `transactions/${transfer.id}`)).statusCode).toBe(404);
    expect(await list(alice.headers)).toEqual([transfer]);
  });

  it('never turns into an expense, nor an expense into a transfer', async () => {
    const { alice, transfer } = await aTransfer();
    const expense = await createTransaction(ctx.app, alice.headers, alice.cash.id);

    const asExpense = await call(ctx.app, {
      method: 'PUT',
      url: `${API}/transactions/${transfer.id}`,
      headers: alice.headers,
      payload: buildTransactionPayload(alice.cash.id),
    });
    const asTransfer = await update(
      alice.headers,
      expense.id,
      buildTransferPayload(alice.cash.id, alice.bank.id),
    );

    expect(asExpense.statusCode).toBe(404);
    expect(asTransfer.statusCode).toBe(404);
    expect(await list(alice.headers)).toEqual([expense, transfer]);
  });

  describe('fees', () => {
    async function aTransferWithFees() {
      const alice = await aUser();
      const { id: categoryId } = await createCategory(ctx.app, alice.headers, {
        name: 'Bank fees',
      });
      const lines = [
        { categoryId, amount: 200, description: 'Fees' },
        { categoryId: null, amount: 50, description: null },
      ];
      const transfer = await createTransfer(ctx.app, alice.headers, alice.cash.id, alice.bank.id, {
        amount: 1000,
        lines,
      });
      const fees = {
        ...omit(transfer, 'toAccountId'),
        type: 'expense',
        isTransferFee: true,
        amount: 250,
      };
      return { alice, categoryId, lines, transfer, fees };
    }

    it('are taken on top of what arrives, and listed as an expense of the source', async () => {
      const { alice, categoryId, lines, transfer, fees } = await aTransferWithFees();

      expect(transfer).toMatchObject({ type: 'transfer', amount: 1000, lines });
      const listed = await list(alice.headers);
      expect(listed).toHaveLength(2);
      expect(listed).toEqual(expect.arrayContaining([transfer, fees]));
      expect(await findLines(ctx.app, transfer.id)).toEqual(
        expect.arrayContaining([
          { key: null, accountId: alice.cash.id, activityId: null, amount: -1250 },
          { key: null, accountId: alice.bank.id, activityId: null, amount: 1000 },
          { key: null, accountId: categoryId, activityId: null, amount: 200 },
          expect.objectContaining({ key: 'uncategorized_expense', amount: 50 }),
        ]),
      );
    });

    it('count once in the budget, without the money moved', async () => {
      const { alice, categoryId } = await aTransferWithFees();

      const res = await call(ctx.app, {
        method: 'GET',
        url: `${API}/budgets/expenses?month=2026-01`,
        headers: alice.headers,
      });

      expect(res.json()).toHaveLength(2);
      expect(res.json()).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ categoryId, amount: 200 }),
          expect.objectContaining({ categoryId: null, amount: 50 }),
        ]),
      );
    });

    it('can be changed, removed and added back, even in an archived category', async () => {
      const { alice, categoryId, transfer, lines } = await aTransferWithFees();
      await remove(alice.headers, `categories/${categoryId}`);
      const change = (next: typeof lines) =>
        update(
          alice.headers,
          transfer.id,
          buildTransferPayload(alice.cash.id, alice.bank.id, { amount: 1000, lines: next }),
        );

      const changed = await change([{ ...lines[0], amount: 300 }]);
      expect(changed.statusCode).toBe(200);
      expect(await list(alice.headers)).toMatchObject([
        { type: 'transfer', amount: 1000, lines: [{ amount: 300 }] },
        { type: 'expense', amount: 300 },
      ]);

      expect((await change([])).statusCode).toBe(200);
      expect(await list(alice.headers)).toMatchObject([{ type: 'transfer', lines: [] }]);

      expect((await change([lines[1]])).statusCode).toBe(200);
      expect(await list(alice.headers)).toHaveLength(2);
    });

    it('never let the transfer be edited as an expense', async () => {
      const { alice, transfer } = await aTransferWithFees();
      const before = await list(alice.headers);

      for (const accountId of [alice.cash.id, alice.bank.id]) {
        const res = await call(ctx.app, {
          method: 'PUT',
          url: `${API}/transactions/${transfer.id}`,
          headers: alice.headers,
          payload: buildTransactionPayload(accountId),
        });
        expect(res.statusCode).toBe(404);
      }
      expect(await list(alice.headers)).toEqual(before);
    });

    it('are deleted with the transfer', async () => {
      const { alice, transfer } = await aTransferWithFees();

      expect((await remove(alice.headers, `transactions/${transfer.id}`)).statusCode).toBe(204);

      expect(await list(alice.headers)).toEqual([]);
    });

    it('refuse an income category, and save nothing', async () => {
      const alice = await aUser();
      const income = await createCategory(ctx.app, alice.headers, { type: 'income' });

      const res = await create(
        alice.headers,
        buildTransferPayload(alice.cash.id, alice.bank.id, {
          lines: [{ categoryId: income.id, amount: 200, description: null }],
        }),
      );

      expect(res.statusCode).toBe(404);
      expect(res.json().code).toBe('CATEGORY_NOT_FOUND');
      expect(await ctx.app.db.select().from(journalEntries)).toHaveLength(0);
    });

    it.each(['cash', 'bank'] as const)(
      'stay an expense of their account (%s deleted)',
      async (name) => {
        const { alice, fees } = await aTransferWithFees();
        await remove(alice.headers, `accounts/${alice[name].id}`);

        const expenses = (await list(alice.headers)).filter(({ type }) => type === 'expense');

        expect(expenses).toEqual(name === 'cash' ? [] : [fees]);
      },
    );
  });

  describe('when an account is deleted', () => {
    it.each(['cash', 'bank'] as const)(
      'stays listed for the other one, but can no longer change (%s)',
      async (name) => {
        const { alice, transfer } = await aTransfer();
        const savings = await createAccount(ctx.app, alice.headers);
        await remove(alice.headers, `accounts/${alice[name].id}`);
        const kept = name === 'cash' ? alice.bank : alice.cash;

        const edited = await update(
          alice.headers,
          transfer.id,
          buildTransferPayload(kept.id, savings.id),
        );
        const removed = await remove(alice.headers, `transactions/${transfer.id}`);

        expect(edited.statusCode).toBe(404);
        expect(removed.statusCode).toBe(404);
        expect(await list(alice.headers)).toEqual([transfer]);
      },
    );

    it('is no longer listed once both are deleted, but is kept', async () => {
      const { alice, transfer } = await aTransfer();
      await createAccount(ctx.app, alice.headers);
      await remove(alice.headers, `accounts/${alice.cash.id}`);
      await remove(alice.headers, `accounts/${alice.bank.id}`);

      expect(await list(alice.headers)).toEqual([]);
      expect((await findEntry(ctx.app, transfer.id)).deletedAt).toBeNull();
    });
  });
});

import { and, eq, isNotNull } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { accounts } from '@compta/db';
import { setupTestApp } from '../helpers/app.js';
import { API, call } from '../helpers/api.js';
import { registerUser } from '../helpers/auth.js';
import {
  buildTransactionPayload,
  buildTransferPayload,
  createAccount,
  createCategory,
  createTransaction,
  listAccounts,
} from '../helpers/data.js';
import { failWritesTo, findEntry, findLines } from '../helpers/db.js';

import type { AllTransactionResponse } from '@compta/contracts';

const NON_EXISTENT_ID = '00000000-0000-4000-8000-000000000000';

describe('accounts', () => {
  const ctx = setupTestApp();

  const create = (headers: Record<string, string>, payload: unknown) =>
    call(ctx.app, { method: 'POST', url: `${API}/accounts`, headers, payload: payload as object });
  const rename = (headers: Record<string, string>, id: string, name: string) =>
    call(ctx.app, {
      method: 'PUT',
      url: `${API}/accounts/${id}`,
      headers,
      payload: { name, openingBalance: null },
    });
  const remove = (headers: Record<string, string>, id: string) =>
    call(ctx.app, { method: 'DELETE', url: `${API}/accounts/${id}`, headers });

  const findBuiltInAccounts = (userId: string) =>
    ctx.app.db
      .select()
      .from(accounts)
      .where(and(eq(accounts.userId, userId), isNotNull(accounts.key)))
      .orderBy(accounts.key);

  describe('GET /accounts', () => {
    it('lists the default account of a new user as { id, name, openingBalance }', async () => {
      const alice = await registerUser(ctx.app);

      const res = await call(ctx.app, {
        method: 'GET',
        url: `${API}/accounts`,
        headers: alice.headers,
      });

      expect(res.statusCode).toBe(200);
      expect(res.json()).toEqual([
        { id: expect.any(String), name: 'Personal', openingBalance: null },
      ]);
    });

    it("never includes other users' accounts", async () => {
      const alice = await registerUser(ctx.app);
      const bob = await registerUser(ctx.app, { username: 'bob' });
      const bobSavings = await createAccount(ctx.app, bob.headers, 'Bob savings');

      const aliceAccounts = await listAccounts(ctx.app, alice.headers);

      expect(aliceAccounts.map((a) => a.id)).not.toContain(bobSavings.id);
      expect(aliceAccounts).toHaveLength(1);
    });

    it('excludes deleted accounts', async () => {
      const alice = await registerUser(ctx.app);
      const savings = await createAccount(ctx.app, alice.headers);
      await remove(alice.headers, savings.id);

      const list = await listAccounts(ctx.app, alice.headers);

      expect(list.map((a) => a.id)).not.toContain(savings.id);
    });
  });

  describe('POST /accounts', () => {
    it('creates an account for the current user', async () => {
      const alice = await registerUser(ctx.app);

      const res = await create(alice.headers, { name: 'Savings', openingBalance: null });

      expect(res.statusCode).toBe(201);
      expect(res.json()).toEqual({ id: expect.any(String), name: 'Savings', openingBalance: null });
      const [row] = await ctx.app.db.select().from(accounts).where(eq(accounts.id, res.json().id));
      expect(row).toMatchObject({
        userId: alice.user.id,
        name: 'Savings',
        type: 'asset',
        purpose: 'wallet',
        isActive: true,
        deletedAt: null,
      });
    });

    it.each([2, 50])('accepts a name of %i characters', async (length) => {
      const alice = await registerUser(ctx.app);

      const res = await create(alice.headers, { name: 'a'.repeat(length), openingBalance: null });

      expect(res.statusCode).toBe(201);
    });

    it.each([
      { name: 'a 1-character name', payload: { name: 'a', openingBalance: null } },
      { name: 'a 51-character name', payload: { name: 'a'.repeat(51), openingBalance: null } },
      { name: 'a missing name', payload: { openingBalance: null } },
      { name: 'an object as name', payload: { name: { first: 'Savings' }, openingBalance: null } },
    ])('rejects $name', async ({ payload }) => {
      const alice = await registerUser(ctx.app);

      const res = await create(alice.headers, payload);

      expect(res.statusCode).toBe(400);
      expect(res.json().code).toBe('VALIDATION_ERROR');
    });
  });

  describe('POST /accounts naming rules', () => {
    it('allows two accounts with the same name', async () => {
      const alice = await registerUser(ctx.app);
      await createAccount(ctx.app, alice.headers, 'Savings');

      const res = await create(alice.headers, { name: 'Savings', openingBalance: null });

      expect(res.statusCode).toBe(201);
    });

    it('rejects a name made only of spaces', async () => {
      const alice = await registerUser(ctx.app);

      const res = await create(alice.headers, { name: '   ', openingBalance: null });

      expect(res.statusCode).toBe(400);
      expect(JSON.stringify(res.json().details)).toContain('Name cannot be blank');
    });
  });

  describe('PUT /accounts/:id', () => {
    it('renames the account and keeps its transactions', async () => {
      const alice = await registerUser(ctx.app);
      const savings = await createAccount(ctx.app, alice.headers);
      const transaction = await createTransaction(ctx.app, alice.headers, savings.id);

      const res = await rename(alice.headers, savings.id, 'Bank');

      expect(res.statusCode).toBe(200);
      expect(res.json()).toEqual({ id: savings.id, name: 'Bank', openingBalance: null });
      expect(await listAccounts(ctx.app, alice.headers)).toContainEqual(res.json());
      expect(await findEntry(ctx.app, transaction.id)).toMatchObject({ deletedAt: null });
    });

    it.each(['a', '   ', 'a'.repeat(51)])('rejects the name "%s"', async (name) => {
      const alice = await registerUser(ctx.app);
      const [personal] = await listAccounts(ctx.app, alice.headers);

      const res = await rename(alice.headers, personal.id, name);

      expect(res.statusCode).toBe(400);
      expect(await listAccounts(ctx.app, alice.headers)).toEqual([personal]);
    });

    it("answers 404 for another user's account and leaves it intact", async () => {
      const alice = await registerUser(ctx.app);
      const bob = await registerUser(ctx.app, { username: 'bob' });
      const before = await listAccounts(ctx.app, bob.headers);

      const res = await rename(alice.headers, before[0].id, 'Hacked');

      expect(res.statusCode).toBe(404);
      expect(res.json().code).toBe('ACCOUNT_NOT_FOUND');
      expect(await listAccounts(ctx.app, bob.headers)).toEqual(before);
    });

    it('answers 404 for a deleted account', async () => {
      const alice = await registerUser(ctx.app);
      const savings = await createAccount(ctx.app, alice.headers);
      await remove(alice.headers, savings.id);

      expect((await rename(alice.headers, savings.id, 'Bank')).statusCode).toBe(404);
    });

    it('answers 404 for a category and for built-in accounts', async () => {
      const alice = await registerUser(ctx.app);
      const category = await createCategory(ctx.app, alice.headers);
      const builtIn = await findBuiltInAccounts(alice.user.id);

      for (const { id } of [category, ...builtIn]) {
        expect((await rename(alice.headers, id, 'Bank')).statusCode).toBe(404);
      }

      expect(await findBuiltInAccounts(alice.user.id)).toEqual(builtIn);
    });
  });

  describe('opening balance', () => {
    const opening = { amount: 25_000, date: '2026-01-01' };

    const setOpening = (headers: Record<string, string>, id: string, openingBalance: unknown) =>
      call(ctx.app, {
        method: 'PUT',
        url: `${API}/accounts/${id}`,
        headers,
        payload: { name: 'Savings', openingBalance },
      });
    const listTransactions = async (headers: Record<string, string>) =>
      (
        await call(ctx.app, { method: 'GET', url: `${API}/transactions`, headers })
      ).json() as AllTransactionResponse;

    it.each([25_000, -4_000])('saves %i as a dated entry', async (amount) => {
      const alice = await registerUser(ctx.app);

      const savings = await createAccount(ctx.app, alice.headers, 'Savings', {
        ...opening,
        amount,
      });

      expect(savings.openingBalance).toEqual({ amount, date: '2026-01-01' });
      expect(await listAccounts(ctx.app, alice.headers)).toContainEqual(savings);
      const [entry] = await listTransactions(alice.headers);
      expect(entry).toMatchObject({
        accountId: savings.id,
        type: 'opening',
        amount,
        date: '2026-01-01',
        categoryId: null,
        description: null,
      });
      expect(await findLines(ctx.app, entry.id)).toMatchObject([
        { accountId: savings.id, amount },
        { key: 'opening_balance', amount: -amount },
      ]);
    });

    it('edits the same entry when it changes', async () => {
      const alice = await registerUser(ctx.app);
      const savings = await createAccount(ctx.app, alice.headers, 'Savings', opening);
      const [before] = await listTransactions(alice.headers);

      const changed = { amount: -300, date: '2026-02-01' };
      const res = await setOpening(alice.headers, savings.id, changed);

      expect(res.statusCode).toBe(200);
      expect(res.json()).toEqual({ ...savings, openingBalance: changed });
      expect(await listTransactions(alice.headers)).toEqual([{ ...before, ...changed }]);
    });

    it('can be removed, then set again', async () => {
      const alice = await registerUser(ctx.app);
      const savings = await createAccount(ctx.app, alice.headers, 'Savings', opening);

      await setOpening(alice.headers, savings.id, null);
      expect(await listTransactions(alice.headers)).toEqual([]);
      expect(await listAccounts(ctx.app, alice.headers)).toContainEqual({
        ...savings,
        openingBalance: null,
      });

      await setOpening(alice.headers, savings.id, opening);
      expect(await listTransactions(alice.headers)).toHaveLength(1);
      expect(await listAccounts(ctx.app, alice.headers)).toContainEqual(savings);
    });

    it('leaves the opening balances of other accounts alone', async () => {
      const alice = await registerUser(ctx.app);
      const savings = await createAccount(ctx.app, alice.headers, 'Savings', opening);
      const bank = await createAccount(ctx.app, alice.headers, 'Bank', opening);

      await setOpening(alice.headers, savings.id, null);

      expect(await listAccounts(ctx.app, alice.headers)).toContainEqual(bank);
    });

    it('creates no account when its opening balance cannot be saved', async () => {
      const alice = await registerUser(ctx.app);
      await failWritesTo(ctx.app, 'entry_lines', 'INSERT');

      const res = await create(alice.headers, { name: 'Savings', openingBalance: opening });

      expect(res.statusCode).toBe(500);
      expect(await listAccounts(ctx.app, alice.headers)).toHaveLength(1);
    });

    it.each([
      { name: 'an amount of 0', openingBalance: { ...opening, amount: 0 } },
      { name: 'a decimal amount', openingBalance: { ...opening, amount: 1.5 } },
      { name: 'too large an amount', openingBalance: { ...opening, amount: 2_147_483_648 } },
      { name: 'an impossible date', openingBalance: { ...opening, date: '2026-02-30' } },
      { name: 'a missing date', openingBalance: { amount: 25_000 } },
      { name: 'a missing opening balance', openingBalance: undefined },
    ])('rejects $name', async ({ openingBalance }) => {
      const alice = await registerUser(ctx.app);

      const res = await create(alice.headers, { name: 'Savings', openingBalance });

      expect(res.statusCode).toBe(400);
      expect(res.json().code).toBe('VALIDATION_ERROR');
    });

    it('cannot be edited or deleted as a transaction', async () => {
      const alice = await registerUser(ctx.app);
      const savings = await createAccount(ctx.app, alice.headers, 'Savings', opening);
      const [personal] = await listAccounts(ctx.app, alice.headers);
      const [entry] = await listTransactions(alice.headers);
      const request = (method: 'PUT' | 'DELETE', path: string, payload?: object) =>
        call(ctx.app, {
          method,
          url: `${API}/transactions/${path}`,
          headers: alice.headers,
          payload,
        });

      const responses = [
        await request('PUT', entry.id, buildTransactionPayload(savings.id)),
        await request(
          'PUT',
          `transfers/${entry.id}`,
          buildTransferPayload(savings.id, personal.id),
        ),
        await request('DELETE', entry.id),
      ];

      expect(responses.map((res) => res.statusCode)).toEqual([404, 404, 404]);
      expect(await listTransactions(alice.headers)).toEqual([entry]);
    });
  });

  describe('DELETE /accounts/:id', () => {
    it('soft-deletes the account and keeps its transactions', async () => {
      const alice = await registerUser(ctx.app);
      const savings = await createAccount(ctx.app, alice.headers);
      const transaction = await createTransaction(ctx.app, alice.headers, savings.id);

      const res = await remove(alice.headers, savings.id);

      expect(res.statusCode).toBe(204);
      const [account] = await ctx.app.db.select().from(accounts).where(eq(accounts.id, savings.id));
      expect(account).toMatchObject({ isActive: false, deletedAt: expect.any(Date) });
      const entry = await findEntry(ctx.app, transaction.id);
      expect(entry.deletedAt).toBeNull();
    });

    it('refuses to delete the only account with 409', async () => {
      const alice = await registerUser(ctx.app);
      const [only] = await listAccounts(ctx.app, alice.headers);

      const res = await remove(alice.headers, only.id);

      expect(res.statusCode).toBe(409);
      expect(res.json()).toMatchObject({
        code: 'LAST_ACCOUNT',
        message: 'Cannot delete your only account',
      });
      expect(await listAccounts(ctx.app, alice.headers)).toHaveLength(1);
    });

    it('answers 404 for an unknown id', async () => {
      const alice = await registerUser(ctx.app);

      const res = await remove(alice.headers, NON_EXISTENT_ID);

      expect(res.statusCode).toBe(404);
    });

    it("answers 404 for another user's account and leaves it intact", async () => {
      const alice = await registerUser(ctx.app);
      const bob = await registerUser(ctx.app, { username: 'bob' });
      const bobSavings = await createAccount(ctx.app, bob.headers);

      const res = await remove(alice.headers, bobSavings.id);

      expect(res.statusCode).toBe(404);
      expect((await listAccounts(ctx.app, bob.headers)).map((a) => a.id)).toContain(bobSavings.id);
    });

    it('answers 404 for a built-in account and leaves it intact', async () => {
      const alice = await registerUser(ctx.app);
      await createAccount(ctx.app, alice.headers);
      const builtIn = await findBuiltInAccounts(alice.user.id);
      expect(builtIn).toHaveLength(3);

      for (const { id } of builtIn) {
        expect((await remove(alice.headers, id)).statusCode).toBe(404);
      }

      expect(await findBuiltInAccounts(alice.user.id)).toEqual(builtIn);
    });

    it('answers 404 for an already deleted account', async () => {
      const alice = await registerUser(ctx.app);
      const savings = await createAccount(ctx.app, alice.headers);
      await remove(alice.headers, savings.id);

      const res = await remove(alice.headers, savings.id);

      expect(res.statusCode).toBe(404);
    });

    it('rejects an id that is not a uuid', async () => {
      const alice = await registerUser(ctx.app);

      const res = await remove(alice.headers, 'not-a-uuid');

      expect(res.statusCode).toBe(400);
      expect(res.json().code).toBe('VALIDATION_ERROR');
    });
  });
});

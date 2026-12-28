import { describe, expect, it } from 'vitest';
import { setupTestApp } from '../helpers/app.js';
import { API, call } from '../helpers/api.js';
import { registerUser } from '../helpers/auth.js';
import {
  buildRepaymentPayload,
  createAccount,
  createCategory,
  createLoan,
  createPaidForMe,
  createTransaction,
  createTransfer,
  listAccounts,
} from '../helpers/data.js';

import type {
  BudgetResponse,
  BudgetSuggestionsResponse,
  MonthExpensesResponse,
  SaveBudgetBody,
} from '@compta/contracts';

describe('budgets', () => {
  const ctx = setupTestApp();

  type Headers = Record<string, string>;
  const get = async (headers: Headers, month: string) =>
    (
      (
        await call(ctx.app, { method: 'GET', url: `${API}/budgets?month=${month}`, headers })
      ).json() as BudgetResponse
    ).plan;
  const save = (headers: Headers, month: string, payload: SaveBudgetBody) =>
    call(ctx.app, { method: 'PUT', url: `${API}/budgets/${month}`, headers, payload });
  const suggest = async (headers: Headers, month: string) =>
    (
      await call(ctx.app, {
        method: 'GET',
        url: `${API}/budgets/suggestions?month=${month}`,
        headers,
      })
    ).json() as BudgetSuggestionsResponse;
  const getExpenses = (headers: Headers, month: string) =>
    call(ctx.app, { method: 'GET', url: `${API}/budgets/expenses?month=${month}`, headers });
  const remove = (headers: Headers, path: string) =>
    call(ctx.app, { method: 'DELETE', url: `${API}/${path}`, headers });

  it('reuses the latest plan, and never changes the months before', async () => {
    const { headers } = await registerUser(ctx.app);
    const food = await createCategory(ctx.app, headers);
    const november = { income: 1000, amounts: [{ categoryId: food.id, amount: 300 }] };
    const january = { income: 1200, amounts: [{ categoryId: food.id, amount: 400 }] };

    expect((await save(headers, '2025-11', november)).statusCode).toBe(204);
    expect((await save(headers, '2026-01', january)).statusCode).toBe(204);

    expect(await get(headers, '2025-10')).toBeNull();
    expect(await get(headers, '2025-11')).toEqual({ month: '2025-11', ...november });
    expect(await get(headers, '2025-12')).toEqual({ month: '2025-11', ...november });
    expect(await get(headers, '2026-03')).toEqual({ month: '2026-01', ...january });
  });

  it('replaces the plan of a month, even when saved twice at once', async () => {
    const { headers } = await registerUser(ctx.app);
    const food = await createCategory(ctx.app, headers);
    const fuel = await createCategory(ctx.app, headers, { name: 'Fuel' });
    await save(headers, '2026-01', {
      income: 1000,
      amounts: [
        { categoryId: food.id, amount: 300 },
        { categoryId: fuel.id, amount: 100 },
      ],
    });

    const plan = { income: 900, amounts: [{ categoryId: fuel.id, amount: 50 }] };
    const results = await Promise.all([1, 2, 3].map(() => save(headers, '2026-01', plan)));

    expect(results.map(({ statusCode }) => statusCode)).toEqual([204, 204, 204]);
    expect(await get(headers, '2026-01')).toEqual({ month: '2026-01', ...plan });
  });

  it('refuses a category that cannot be planned, and saves nothing', async () => {
    const { headers } = await registerUser(ctx.app);
    const bob = await registerUser(ctx.app, { username: 'bob' });
    const food = await createCategory(ctx.app, headers);
    const [wallet] = await listAccounts(ctx.app, headers);
    const refused = [
      await createCategory(ctx.app, headers, { name: 'Salary', type: 'income' }),
      await createCategory(ctx.app, bob.headers),
      wallet,
      food, // twice
    ];

    for (const { id } of refused) {
      const res = await save(headers, '2026-01', {
        income: 1000,
        amounts: [
          { categoryId: food.id, amount: 300 },
          { categoryId: id, amount: 100 },
        ],
      });
      expect(res.statusCode).toBe(404);
      expect(res.json().code).toBe('CATEGORY_NOT_FOUND');
    }

    expect(await get(headers, '2026-01')).toBeNull();
  });

  it('keeps an archived category until the month it was archived in', async () => {
    const { headers } = await registerUser(ctx.app);
    const { id } = await createCategory(ctx.app, headers);
    const plan = { income: 1000, amounts: [{ categoryId: id, amount: 300 }] };
    await save(headers, '2020-01', plan);

    await remove(headers, `categories/${id}`);

    expect((await get(headers, '2020-01'))?.amounts).toEqual(plan.amounts);
    expect((await get(headers, '2999-01'))?.amounts).toEqual([]);
    expect((await save(headers, '2020-01', plan)).statusCode).toBe(204);
    expect((await save(headers, '2999-01', plan)).statusCode).toBe(404);
  });

  it.each([
    { name: 'no income', payload: { income: 0, amounts: [] } },
    { name: 'a decimal income', payload: { income: 1.5, amounts: [] } },
    { name: 'a negative amount', payload: { income: 10, amounts: [-5] } },
    { name: 'an amount of 0', payload: { income: 10, amounts: [0] } },
    { name: 'too large an amount', payload: { income: 10, amounts: [2_147_483_648] } },
  ])('refuses $name', async ({ payload: { income, amounts } }) => {
    const { headers } = await registerUser(ctx.app);
    const { id: categoryId } = await createCategory(ctx.app, headers);

    const res = await save(headers, '2026-01', {
      income,
      amounts: amounts.map((amount) => ({ categoryId, amount })),
    });

    expect(res.statusCode).toBe(400);
    expect(res.json().code).toBe('VALIDATION_ERROR');
  });

  it("never shows another user's plan, expenses or averages", async () => {
    const alice = await registerUser(ctx.app);
    const bob = await registerUser(ctx.app, { username: 'bob' });
    const [wallet] = await listAccounts(ctx.app, bob.headers);
    await save(bob.headers, '2026-01', { income: 1000, amounts: [] });
    await createTransaction(ctx.app, bob.headers, wallet.id);

    expect(await get(alice.headers, '2026-01')).toBeNull();
    expect((await getExpenses(alice.headers, '2026-01')).json()).toEqual([]);
    expect(await suggest(alice.headers, '2026-02')).toEqual({ income: null, amounts: [] });
  });

  it('suggests the lowest income and the average spending of the last 3 months', async () => {
    const { headers } = await registerUser(ctx.app);
    const food = await createCategory(ctx.app, headers);
    const old = await createCategory(ctx.app, headers, { name: 'Old' });
    const [wallet] = await listAccounts(ctx.app, headers);
    const record = (date: string, amount: number, overrides: Record<string, unknown> = {}) =>
      createTransaction(ctx.app, headers, wallet.id, { date, amount, ...overrides });
    await record('2026-02-10', 900, { type: 'income' });
    await record('2026-02-20', 100, { type: 'income' });
    await record('2026-03-10', 800, { type: 'income' });
    await record('2026-02-05', 100, { categoryId: food.id });
    await record('2026-03-31', 201, { categoryId: food.id });
    await record('2026-03-05', 70, { categoryId: old.id });
    await record('2026-03-05', 50);
    await record('2025-12-31', 9000, { categoryId: food.id });
    await record('2026-04-01', 9000, { categoryId: food.id });
    await remove(headers, `categories/${old.id}`);

    expect(await suggest(headers, '2026-04')).toEqual({
      income: 800,
      amounts: [{ categoryId: food.id, amount: 151 }],
    });
  });

  describe('expenses of a month', () => {
    it('lists only that month, newest first, without income, transfers or deleted ones', async () => {
      const { headers } = await registerUser(ctx.app);
      const food = await createCategory(ctx.app, headers);
      const [wallet] = await listAccounts(ctx.app, headers);
      const savings = await createAccount(ctx.app, headers);
      const spend = (overrides: Record<string, unknown>) =>
        createTransaction(ctx.app, headers, wallet.id, overrides);
      await spend({ date: '2026-01-01', amount: 100, categoryId: food.id });
      await spend({ date: '2026-01-31', amount: 200 });
      await spend({ date: '2025-12-31' });
      await spend({ date: '2026-02-01' });
      await spend({ type: 'income' });
      const deleted = await spend({});
      await remove(headers, `transactions/${deleted.id}`);
      await createTransfer(ctx.app, headers, wallet.id, savings.id);

      const res = await getExpenses(headers, '2026-01');

      expect(res.json()).toEqual([
        {
          id: expect.any(String),
          categoryId: null,
          description: 'Groceries',
          amount: 200,
          date: '2026-01-31',
        },
        {
          id: expect.any(String),
          categoryId: food.id,
          description: 'Groceries',
          amount: 100,
          date: '2026-01-01',
        },
      ]);
    });

    it('counts what someone paid for me once, and only the interest of a repayment', async () => {
      const { headers } = await registerUser(ctx.app);
      const food = await createCategory(ctx.app, headers);
      const [wallet] = await listAccounts(ctx.app, headers);
      const paidForMe = await createPaidForMe(ctx.app, headers, { categoryId: food.id });
      const loan = await createLoan(ctx.app, headers, wallet.id, { name: 'Bank' });
      for (const [id, interest] of [
        [paidForMe.id, 0],
        [loan.id, 50],
      ] as const) {
        await call(ctx.app, {
          method: 'POST',
          url: `${API}/debts/${id}/repayments`,
          headers,
          payload: buildRepaymentPayload(wallet.id, { interest, date: '2026-01-20' }),
        });
      }

      const expenses = (await getExpenses(headers, '2026-01')).json() as MonthExpensesResponse;

      expect(expenses).toMatchObject([
        { categoryId: null, description: 'Bank', amount: 50 },
        { categoryId: food.id, description: 'Rakoto', amount: 1000 },
      ]);
      expect(expenses).toHaveLength(2);
    });

    it('keeps the expenses of a deleted account', async () => {
      const { headers } = await registerUser(ctx.app);
      const savings = await createAccount(ctx.app, headers);
      await createTransaction(ctx.app, headers, savings.id);

      await remove(headers, `accounts/${savings.id}`);

      expect((await getExpenses(headers, '2026-01')).json()).toHaveLength(1);
    });

    it.each(['2026', '2026-13', 'january'])('refuses the month %s', async (month) => {
      const { headers } = await registerUser(ctx.app);

      expect((await getExpenses(headers, month)).statusCode).toBe(400);
    });
  });
});

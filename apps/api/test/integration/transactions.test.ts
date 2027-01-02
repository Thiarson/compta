import { and, eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { accounts, journalEntries } from '@compta/db';
import { setupTestApp } from '../helpers/app.js';
import { API, call, omit } from '../helpers/api.js';
import { registerUser } from '../helpers/auth.js';
import {
  buildTransactionPayload,
  createAccount,
  createActivity,
  createCategory,
  createTransaction,
  listAccounts,
} from '../helpers/data.js';
import { failWritesTo, findEntry, findLines } from '../helpers/db.js';

const aLine = { categoryId: null, amount: 100, description: null };
const NON_EXISTENT_ID = '00000000-0000-4000-8000-000000000000';

describe('transactions', () => {
  const ctx = setupTestApp();

  type Headers = Record<string, string>;
  const list = async (headers: Headers) =>
    (await call(ctx.app, { method: 'GET', url: `${API}/transactions`, headers })).json() as {
      id: string;
      date: string;
    }[];
  const create = (headers: Headers, payload: unknown) =>
    call(ctx.app, {
      method: 'POST',
      url: `${API}/transactions`,
      headers,
      payload: payload as object,
    });
  const remove = (headers: Headers, id: string) =>
    call(ctx.app, { method: 'DELETE', url: `${API}/transactions/${id}`, headers });

  const update = (headers: Headers, id: string, payload: unknown) =>
    call(ctx.app, {
      method: 'PUT',
      url: `${API}/transactions/${id}`,
      headers,
      payload: payload as object,
    });

  async function aUser(username = 'alice') {
    const user = await registerUser(ctx.app, { username });
    const [account] = await listAccounts(ctx.app, user.headers);
    return { ...user, account };
  }

  describe('POST /transactions', () => {
    it.each(['income', 'expense'])('creates an %s transaction', async (type) => {
      const alice = await aUser();
      const payload = buildTransactionPayload(alice.account.id, { type });

      const res = await create(alice.headers, payload);

      expect(res.statusCode).toBe(201);
      expect(res.json()).toEqual({
        id: expect.any(String),
        accountId: alice.account.id,
        activityId: null,
        type,
        lines: payload.lines,
        amount: 1500,
        description: payload.description,
        date: payload.date,
        createdAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T.+Z$/),
      });
    });

    it('persists the transaction', async () => {
      const alice = await aUser();

      const res = await create(alice.headers, buildTransactionPayload(alice.account.id));

      expect(await findEntry(ctx.app, res.json().id)).toMatchObject({
        userId: alice.user.id,
        deletedAt: null,
      });
    });

    it.each([
      { type: 'income', key: 'uncategorized_income', walletAmount: 1500 },
      { type: 'expense', key: 'uncategorized_expense', walletAmount: -1500 },
    ])('balances an $type with the $key account', async ({ type, key, walletAmount }) => {
      const alice = await aUser();

      const res = await create(alice.headers, buildTransactionPayload(alice.account.id, { type }));

      expect(await findLines(ctx.app, res.json().id)).toEqual([
        { key: null, accountId: alice.account.id, activityId: null, amount: walletAmount },
        { key, accountId: expect.any(String), activityId: null, amount: -walletAmount },
      ]);
    });

    it('saves no entry when its lines cannot be saved', async () => {
      const alice = await aUser();
      await failWritesTo(ctx.app, 'entry_lines', 'INSERT');

      const res = await create(alice.headers, buildTransactionPayload(alice.account.id));

      expect(res.statusCode).toBe(500);
      expect(await ctx.app.db.select().from(journalEntries)).toHaveLength(0);
    });

    describe('validation', () => {
      it.each(['accountId', 'activityId', 'type', 'lines', 'description', 'date'])(
        'rejects a missing %s',
        async (field) => {
          const alice = await aUser();
          const res = await create(
            alice.headers,
            omit(buildTransactionPayload(alice.account.id), field),
          );

          expect(res.statusCode).toBe(400);
          expect(res.json().code).toBe('VALIDATION_ERROR');
        },
      );

      it.each([
        { name: 'an amount of 0', overrides: { amount: 0 } },
        { name: 'a negative amount', overrides: { amount: -5 } },
        { name: 'a non-numeric amount', overrides: { amount: 'abc' } },
        { name: 'no line', overrides: { lines: [] } },
        { name: 'too many lines', overrides: { lines: Array(21).fill(aLine) } },
        { name: 'a line without amount', overrides: { lines: [omit(aLine, 'amount')] } },
        { name: 'a line without category', overrides: { lines: [omit(aLine, 'categoryId')] } },
        {
          name: 'a 1-character line description',
          overrides: { lines: [{ ...aLine, description: 'a' }] },
        },
        { name: 'an unknown type', overrides: { type: 'transfer' } },
        { name: 'a 1-character description', overrides: { description: 'a' } },
        { name: 'a 201-character description', overrides: { description: 'a'.repeat(201) } },
        { name: 'a non-uuid accountId', overrides: { accountId: 'abc' } },
        { name: 'a non-uuid categoryId', overrides: { categoryId: 'abc' } },
        { name: 'a non-uuid activityId', overrides: { activityId: 'abc' } },
        { name: 'a malformed date', overrides: { date: '15/01/2026' } },
        { name: 'a datetime instead of a date', overrides: { date: '2026-01-15T10:00:00Z' } },
        { name: 'an impossible date', overrides: { date: '2026-02-30' } },
      ])('rejects $name', async ({ overrides }) => {
        const alice = await aUser();

        const res = await create(
          alice.headers,
          buildTransactionPayload(alice.account.id, overrides),
        );

        expect(res.statusCode).toBe(400);
        expect(res.json().code).toBe('VALIDATION_ERROR');
      });

      it.each([2, 200])('accepts a description of %i characters', async (length) => {
        const alice = await aUser();

        const res = await create(
          alice.headers,
          buildTransactionPayload(alice.account.id, { description: 'a'.repeat(length) }),
        );

        expect(res.statusCode).toBe(201);
      });

      it('rejects a decimal amount with a clear message', async () => {
        const alice = await aUser();

        const res = await create(
          alice.headers,
          buildTransactionPayload(alice.account.id, { amount: 12.5 }),
        );

        expect(res.statusCode).toBe(400);
        expect(JSON.stringify(res.json().details)).toContain('Amount must be a whole number');
      });
    });

    describe('amount range', () => {
      const INT_MAX = 2_147_483_647;

      it('stores and returns the largest supported amount unchanged', async () => {
        const alice = await aUser();

        const res = await create(
          alice.headers,
          buildTransactionPayload(alice.account.id, { amount: INT_MAX }),
        );

        expect(res.statusCode).toBe(201);
        expect(res.json().amount).toBe(INT_MAX);
      });

      it('rejects an amount too large for the database with 400 instead of crashing', async () => {
        const alice = await aUser();

        const res = await create(
          alice.headers,
          buildTransactionPayload(alice.account.id, { amount: INT_MAX + 1 }),
        );

        expect(res.statusCode).toBe(400);
        expect(JSON.stringify(res.json().details)).toContain('Amount is too large');
      });
    });

    describe('ownership', () => {
      it("answers 404 for another user's account and creates nothing", async () => {
        const alice = await aUser();
        const bob = await aUser('bob');

        const res = await create(alice.headers, buildTransactionPayload(bob.account.id));

        expect(res.statusCode).toBe(404);
        expect(await ctx.app.db.select().from(journalEntries)).toHaveLength(0);
      });

      it('answers 404 for an unknown account', async () => {
        const alice = await aUser();

        const res = await create(alice.headers, buildTransactionPayload(NON_EXISTENT_ID));

        expect(res.statusCode).toBe(404);
      });

      it.each(['opening_balance', 'uncategorized_income', 'uncategorized_expense'] as const)(
        'answers 404 for the built-in %s account',
        async (key) => {
          const alice = await aUser();
          const [builtIn] = await ctx.app.db
            .select({ id: accounts.id })
            .from(accounts)
            .where(and(eq(accounts.userId, alice.user.id), eq(accounts.key, key)));

          const res = await create(alice.headers, buildTransactionPayload(builtIn.id));

          expect(res.statusCode).toBe(404);
        },
      );

      it('answers 404 for a deleted account', async () => {
        const alice = await aUser();
        const savings = await createAccount(ctx.app, alice.headers);
        await call(ctx.app, {
          method: 'DELETE',
          url: `${API}/accounts/${savings.id}`,
          headers: alice.headers,
        });

        const res = await create(alice.headers, buildTransactionPayload(savings.id));

        expect(res.statusCode).toBe(404);
      });
    });
  });

  describe('GET /transactions', () => {
    it('exposes only the contract fields, never internal columns', async () => {
      const alice = await aUser();
      await createTransaction(ctx.app, alice.headers, alice.account.id);

      const [transaction] = await list(alice.headers);

      expect(Object.keys(transaction).sort()).toEqual(
        [
          'accountId',
          'activityId',
          'amount',
          'createdAt',
          'date',
          'description',
          'id',
          'lines',
          'type',
        ].sort(),
      );
    });

    it('returns an empty list for a new user', async () => {
      const alice = await aUser();

      expect(await list(alice.headers)).toEqual([]);
    });

    it('returns transactions across all of the user’s accounts', async () => {
      const alice = await aUser();
      const savings = await createAccount(ctx.app, alice.headers);
      const a = await createTransaction(ctx.app, alice.headers, alice.account.id);
      const b = await createTransaction(ctx.app, alice.headers, savings.id);

      const ids = (await list(alice.headers)).map((t) => t.id);

      expect(ids).toHaveLength(2);
      expect(ids).toEqual(expect.arrayContaining([a.id, b.id]));
    });

    it("never includes other users' transactions", async () => {
      const alice = await aUser();
      const bob = await aUser('bob');
      await createTransaction(ctx.app, bob.headers, bob.account.id);

      expect(await list(alice.headers)).toEqual([]);
    });

    it('excludes soft-deleted transactions', async () => {
      const alice = await aUser();
      const deleted = await createTransaction(ctx.app, alice.headers, alice.account.id);
      const kept = await createTransaction(ctx.app, alice.headers, alice.account.id);
      await remove(alice.headers, deleted.id);

      expect((await list(alice.headers)).map((t) => t.id)).toEqual([kept.id]);
    });

    it('excludes the transactions of deleted accounts', async () => {
      const alice = await aUser();
      const savings = await createAccount(ctx.app, alice.headers);
      await createTransaction(ctx.app, alice.headers, savings.id);
      await call(ctx.app, {
        method: 'DELETE',
        url: `${API}/accounts/${savings.id}`,
        headers: alice.headers,
      });

      expect(await list(alice.headers)).toEqual([]);
    });

    it('orders by date descending, then most recently created first', async () => {
      const alice = await aUser();
      const make = (date: string) =>
        createTransaction(ctx.app, alice.headers, alice.account.id, { date });
      const oldest = await make('2026-01-01');
      const newest = await make('2026-03-01');
      const middleFirst = await make('2026-02-01');
      const middleSecond = await make('2026-02-01');

      const ids = (await list(alice.headers)).map((t) => t.id);

      expect(ids).toEqual([newest.id, middleSecond.id, middleFirst.id, oldest.id]);
    });
  });

  describe('PUT /transactions/:id', () => {
    const changes = { type: 'income', amount: 2000, description: 'Refund', date: '2026-02-01' };

    async function aTransaction() {
      const alice = await aUser();
      const transaction = await createTransaction(ctx.app, alice.headers, alice.account.id);
      const payload = buildTransactionPayload(alice.account.id, changes);
      return { alice, transaction, payload };
    }

    it('updates the transaction and returns it', async () => {
      const { alice, transaction, payload } = await aTransaction();

      const res = await update(alice.headers, transaction.id, payload);

      expect(res.statusCode).toBe(200);
      // same keys as before: id and createdAt are kept, no internal column appears
      expect(res.json()).toEqual({
        ...transaction,
        ...changes,
        lines: payload.lines,
      });
      expect(await list(alice.headers)).toEqual([res.json()]);
    });

    it('replaces its lines', async () => {
      const { alice, transaction, payload } = await aTransaction();

      await update(alice.headers, transaction.id, payload);

      expect(await findLines(ctx.app, transaction.id)).toEqual([
        { key: null, accountId: alice.account.id, activityId: null, amount: 2000 },
        {
          key: 'uncategorized_income',
          accountId: expect.any(String),
          activityId: null,
          amount: -2000,
        },
      ]);
    });

    it('changes nothing when its new lines cannot be saved', async () => {
      const { alice, transaction, payload } = await aTransaction();
      await failWritesTo(ctx.app, 'entry_lines', 'INSERT');

      const res = await update(alice.headers, transaction.id, payload);

      expect(res.statusCode).toBe(500);
      expect(await list(alice.headers)).toEqual([transaction]);
    });

    it('records when it was updated', async () => {
      const { alice, transaction, payload } = await aTransaction();
      const before = await findEntry(ctx.app, transaction.id);

      await update(alice.headers, transaction.id, payload);

      const after = await findEntry(ctx.app, transaction.id);
      expect(after.updatedAt.getTime()).toBeGreaterThan(before.updatedAt.getTime());
    });

    it('ignores fields the client may not set', async () => {
      const { alice, transaction, payload } = await aTransaction();
      const before = await findEntry(ctx.app, transaction.id);

      const res = await update(alice.headers, transaction.id, {
        ...payload,
        id: NON_EXISTENT_ID,
        createdAt: '2000-01-01T00:00:00.000Z',
        deletedAt: '2000-01-01T00:00:00.000Z',
      });

      expect(res.statusCode).toBe(200);
      expect(await findEntry(ctx.app, transaction.id)).toMatchObject({
        createdAt: before.createdAt,
        deletedAt: null,
      });
    });

    it.each([
      { name: 'an amount of 0', overrides: { lines: [{ ...aLine, amount: 0 }] } },
      { name: 'a decimal amount', overrides: { lines: [{ ...aLine, amount: 12.5 }] } },
      { name: 'an unknown type', overrides: { type: 'transfer' } },
      { name: 'a 1-character description', overrides: { description: 'a' } },
      { name: 'an impossible date', overrides: { date: '2026-02-30' } },
    ])('rejects $name and changes nothing', async ({ overrides }) => {
      const { alice, transaction, payload } = await aTransaction();

      const res = await update(alice.headers, transaction.id, { ...payload, ...overrides });

      expect(res.statusCode).toBe(400);
      expect(res.json().code).toBe('VALIDATION_ERROR');
      expect(await list(alice.headers)).toEqual([transaction]);
    });

    it('rejects a partial body', async () => {
      const { alice, transaction, payload } = await aTransaction();

      const res = await update(alice.headers, transaction.id, omit(payload, 'date'));

      expect(res.statusCode).toBe(400);
    });

    it('rejects an id that is not a uuid', async () => {
      const { alice, payload } = await aTransaction();

      const res = await update(alice.headers, 'not-a-uuid', payload);

      expect(res.statusCode).toBe(400);
    });

    it('answers 404 for an unknown id', async () => {
      const { alice, payload } = await aTransaction();

      const res = await update(alice.headers, NON_EXISTENT_ID, payload);

      expect(res.statusCode).toBe(404);
    });

    it('answers 404 for a deleted transaction and leaves it unchanged', async () => {
      const { alice, transaction, payload } = await aTransaction();
      await remove(alice.headers, transaction.id);

      const res = await update(alice.headers, transaction.id, payload);

      expect(res.statusCode).toBe(404);
      expect(await findEntry(ctx.app, transaction.id)).toMatchObject({ date: transaction.date });
      expect(await findLines(ctx.app, transaction.id)).toMatchObject([
        { amount: -transaction.amount },
        { amount: transaction.amount },
      ]);
    });

    it('does not move a transaction to another account', async () => {
      const { alice, transaction, payload } = await aTransaction();
      const savings = await createAccount(ctx.app, alice.headers);

      const res = await update(alice.headers, transaction.id, {
        ...payload,
        accountId: savings.id,
      });

      expect(res.statusCode).toBe(404);
      expect(await list(alice.headers)).toEqual([transaction]);
    });

    it('answers 404 once the account is deleted', async () => {
      const alice = await aUser();
      const savings = await createAccount(ctx.app, alice.headers);
      const transaction = await createTransaction(ctx.app, alice.headers, savings.id);
      await call(ctx.app, {
        method: 'DELETE',
        url: `${API}/accounts/${savings.id}`,
        headers: alice.headers,
      });

      const res = await update(alice.headers, transaction.id, buildTransactionPayload(savings.id));

      expect(res.statusCode).toBe(404);
    });

    // with their account id in the body, and with our own
    it.each(['theirs', 'own'])(
      "answers 404 for another user's transaction (%s accountId) and leaves it intact",
      async (accountId) => {
        const alice = await aUser();
        const bob = await aUser('bob');
        const bobTransaction = await createTransaction(ctx.app, bob.headers, bob.account.id);

        const res = await update(
          alice.headers,
          bobTransaction.id,
          buildTransactionPayload(accountId === 'own' ? alice.account.id : bob.account.id, changes),
        );

        expect(res.statusCode).toBe(404);
        expect(await list(bob.headers)).toEqual([bobTransaction]);
      },
    );
  });

  describe('categories', () => {
    const archive = (headers: Headers, id: string) =>
      call(ctx.app, { method: 'DELETE', url: `${API}/categories/${id}`, headers });

    async function aCategorizedTransaction() {
      const alice = await aUser();
      const category = await createCategory(ctx.app, alice.headers);
      const transaction = await createTransaction(ctx.app, alice.headers, alice.account.id, {
        categoryId: category.id,
      });
      const payload = (overrides: object = {}) =>
        buildTransactionPayload(alice.account.id, { categoryId: category.id, ...overrides });
      return { alice, category, transaction, payload };
    }

    it.each([
      { type: 'income', walletAmount: 1500 },
      { type: 'expense', walletAmount: -1500 },
    ] as const)('balances an $type with its category', async ({ type, walletAmount }) => {
      const alice = await aUser();
      const { id: categoryId } = await createCategory(ctx.app, alice.headers, { type });

      const res = await create(
        alice.headers,
        buildTransactionPayload(alice.account.id, { type, categoryId }),
      );

      expect(res.statusCode).toBe(201);
      expect(res.json().lines).toMatchObject([{ categoryId }]);
      expect(await list(alice.headers)).toEqual([res.json()]);
      expect(await findLines(ctx.app, res.json().id)).toEqual(
        expect.arrayContaining([
          { key: null, accountId: alice.account.id, activityId: null, amount: walletAmount },
          { key: null, accountId: categoryId, activityId: null, amount: -walletAmount },
        ]),
      );
    });

    it('can change the category, then remove it', async () => {
      const { alice, transaction, payload } = await aCategorizedTransaction();
      const { id: categoryId } = await createCategory(ctx.app, alice.headers, { name: 'Fuel' });

      await update(alice.headers, transaction.id, payload({ categoryId }));
      expect(await list(alice.headers)).toMatchObject([{ lines: [{ categoryId }] }]);

      await update(alice.headers, transaction.id, payload({ categoryId: null }));
      expect(await list(alice.headers)).toMatchObject([{ lines: [{ categoryId: null }] }]);
    });

    async function unusableCategories(headers: Headers, userId: string) {
      const bob = await aUser('bob');
      const archived = await createCategory(ctx.app, headers);
      await archive(headers, archived.id);
      const [wallet] = await listAccounts(ctx.app, headers);
      const [uncategorized] = await ctx.app.db
        .select({ id: accounts.id })
        .from(accounts)
        .where(and(eq(accounts.userId, userId), eq(accounts.key, 'uncategorized_expense')));
      return {
        "another user's category": (await createCategory(ctx.app, bob.headers)).id,
        'an income category': (await createCategory(ctx.app, headers, { type: 'income' })).id,
        'an archived category': archived.id,
        'a wallet': wallet.id,
        'a built-in account': uncategorized.id,
        'an unknown id': NON_EXISTENT_ID,
      };
    }

    it.each([
      "another user's category",
      'an income category',
      'an archived category',
      'a wallet',
      'a built-in account',
      'an unknown id',
    ] as const)('refuses %s on an expense', async (name) => {
      const { alice, transaction, payload } = await aCategorizedTransaction();
      const categoryId = (await unusableCategories(alice.headers, alice.user.id))[name];

      const responses = [
        await create(alice.headers, payload({ categoryId })),
        await update(alice.headers, transaction.id, payload({ categoryId })),
      ];

      for (const res of responses) {
        expect(res.statusCode).toBe(404);
        expect(res.json().code).toBe('CATEGORY_NOT_FOUND');
      }
      expect(await list(alice.headers)).toEqual([transaction]);
    });

    it('keeps an archived category on the transactions that already have it', async () => {
      const { alice, category, transaction, payload } = await aCategorizedTransaction();
      await archive(alice.headers, category.id);
      expect(await list(alice.headers)).toEqual([transaction]);

      const res = await update(alice.headers, transaction.id, payload({ amount: 2000 }));

      expect(res.statusCode).toBe(200);
      expect(await list(alice.headers)).toEqual([res.json()]);
    });
  });

  describe('lines', () => {
    async function aTransactionWithFees() {
      const alice = await aUser();
      const family = await createCategory(ctx.app, alice.headers, { name: 'Family' });
      const fees = await createCategory(ctx.app, alice.headers, { name: 'Bank fees' });
      const lines = [
        { categoryId: family.id, amount: 1000, description: null },
        { categoryId: fees.id, amount: 200, description: 'Fees' },
      ];
      const payload = buildTransactionPayload(alice.account.id, { lines });
      const res = await create(alice.headers, payload);
      return { alice, family, fees, lines, payload, res };
    }

    it('takes their total from the account, and is listed once', async () => {
      const { alice, family, fees, lines, res } = await aTransactionWithFees();

      expect(res.statusCode).toBe(201);
      expect(res.json()).toMatchObject({ amount: 1200, lines });
      expect(await list(alice.headers)).toEqual([res.json()]);
      expect(await findLines(ctx.app, res.json().id)).toEqual(
        expect.arrayContaining([
          { key: null, accountId: alice.account.id, activityId: null, amount: -1200 },
          { key: null, accountId: family.id, activityId: null, amount: 1000 },
          { key: null, accountId: fees.id, activityId: null, amount: 200 },
        ]),
      );
    });

    it('count in the budget of their own category', async () => {
      const { alice, family, fees } = await aTransactionWithFees();

      const expenses = await call(ctx.app, {
        method: 'GET',
        url: `${API}/budgets/expenses?month=2026-01`,
        headers: alice.headers,
      });

      expect(expenses.json()).toHaveLength(2);
      expect(expenses.json()).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ categoryId: family.id, amount: 1000 }),
          expect.objectContaining({ categoryId: fees.id, amount: 200 }),
        ]),
      );
    });

    it('can be changed, reordered and removed, in the same category or not', async () => {
      const { alice, lines, payload, res } = await aTransactionWithFees();
      const [main, fees] = lines;
      const tip = { ...main, amount: 50, description: 'Tip' };

      for (const next of [[tip, fees, main], [main]]) {
        const updated = await update(alice.headers, res.json().id, { ...payload, lines: next });

        expect(updated.statusCode).toBe(200);
        expect(updated.json().lines).toEqual(next);
        expect(await list(alice.headers)).toEqual([updated.json()]);
      }
    });

    it('saves nothing when the category of one of them cannot be used', async () => {
      const alice = await aUser();
      const lines = [aLine, { ...aLine, categoryId: NON_EXISTENT_ID }];

      const res = await create(alice.headers, buildTransactionPayload(alice.account.id, { lines }));

      expect(res.statusCode).toBe(404);
      expect(await ctx.app.db.select().from(journalEntries)).toHaveLength(0);
    });
  });

  describe('activities', () => {
    const archive = (headers: Headers, id: string) =>
      call(ctx.app, { method: 'DELETE', url: `${API}/activities/${id}`, headers });

    async function anActivityTransaction() {
      const alice = await aUser();
      const activity = await createActivity(ctx.app, alice.headers);
      const transaction = await createTransaction(ctx.app, alice.headers, alice.account.id, {
        activityId: activity.id,
      });
      const payload = (overrides: object = {}) =>
        buildTransactionPayload(alice.account.id, { activityId: activity.id, ...overrides });
      return { alice, activity, transaction, payload };
    }

    it('saves the activity on the category line, never on the wallet line', async () => {
      const { alice, activity, transaction } = await anActivityTransaction();

      expect(transaction.activityId).toBe(activity.id);
      expect(await list(alice.headers)).toEqual([transaction]);
      expect(await findLines(ctx.app, transaction.id)).toMatchObject([
        { accountId: alice.account.id, activityId: null },
        { key: 'uncategorized_expense', activityId: activity.id },
      ]);
    });

    it('can change the activity, then remove it', async () => {
      const { alice, activity, transaction, payload } = await anActivityTransaction();
      const { id: activityId } = await createActivity(ctx.app, alice.headers, {
        name: 'Orchard',
        parentId: activity.id,
      });

      await update(alice.headers, transaction.id, payload({ activityId }));
      expect(await list(alice.headers)).toMatchObject([{ activityId }]);

      await update(alice.headers, transaction.id, payload({ activityId: null }));
      expect(await list(alice.headers)).toMatchObject([{ activityId: null }]);
    });

    it("refuses an archived, unknown or another user's activity", async () => {
      const { alice, transaction, payload } = await anActivityTransaction();
      const bob = await aUser('bob');
      const archived = await createActivity(ctx.app, alice.headers);
      await archive(alice.headers, archived.id);
      const bobActivity = await createActivity(ctx.app, bob.headers);

      for (const activityId of [archived.id, bobActivity.id, NON_EXISTENT_ID]) {
        for (const res of [
          await create(alice.headers, payload({ activityId })),
          await update(alice.headers, transaction.id, payload({ activityId })),
        ]) {
          expect(res.statusCode).toBe(404);
          expect(res.json().code).toBe('ACTIVITY_NOT_FOUND');
        }
      }
      expect(await list(alice.headers)).toEqual([transaction]);
    });

    it('keeps an archived activity on the transactions that already have it', async () => {
      const { alice, activity, transaction, payload } = await anActivityTransaction();
      await archive(alice.headers, activity.id);

      const res = await update(alice.headers, transaction.id, payload({ amount: 2000 }));

      expect(res.statusCode).toBe(200);
      expect(await list(alice.headers)).toEqual([res.json()]);
    });
  });

  describe('DELETE /transactions/:id', () => {
    it('answers 404 once the account is deleted, and keeps the entry', async () => {
      const alice = await aUser();
      const savings = await createAccount(ctx.app, alice.headers);
      const transaction = await createTransaction(ctx.app, alice.headers, savings.id);
      await call(ctx.app, {
        method: 'DELETE',
        url: `${API}/accounts/${savings.id}`,
        headers: alice.headers,
      });

      expect((await remove(alice.headers, transaction.id)).statusCode).toBe(404);
      expect((await findEntry(ctx.app, transaction.id)).deletedAt).toBeNull();
    });

    it('soft-deletes the transaction', async () => {
      const alice = await aUser();
      const transaction = await createTransaction(ctx.app, alice.headers, alice.account.id);

      const res = await remove(alice.headers, transaction.id);

      expect(res.statusCode).toBe(204);
      const entry = await findEntry(ctx.app, transaction.id);
      expect(entry.deletedAt).toBeInstanceOf(Date);
      expect(await list(alice.headers)).toEqual([]);
    });

    it('answers 404 when deleted a second time', async () => {
      const alice = await aUser();
      const transaction = await createTransaction(ctx.app, alice.headers, alice.account.id);
      await remove(alice.headers, transaction.id);

      expect((await remove(alice.headers, transaction.id)).statusCode).toBe(404);
    });

    it('answers 404 for an unknown id', async () => {
      const alice = await aUser();

      expect((await remove(alice.headers, NON_EXISTENT_ID)).statusCode).toBe(404);
    });

    it("answers 404 for another user's transaction and leaves it intact", async () => {
      const alice = await aUser();
      const bob = await aUser('bob');
      const bobTransaction = await createTransaction(ctx.app, bob.headers, bob.account.id);

      const res = await remove(alice.headers, bobTransaction.id);

      expect(res.statusCode).toBe(404);
      expect((await list(bob.headers)).map((t) => t.id)).toEqual([bobTransaction.id]);
    });

    it('rejects an id that is not a uuid', async () => {
      const alice = await aUser();

      const res = await remove(alice.headers, 'not-a-uuid');

      expect(res.statusCode).toBe(400);
    });
  });
});

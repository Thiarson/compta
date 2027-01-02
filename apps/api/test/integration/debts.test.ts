import ExcelJS from 'exceljs';
import { eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { debts, users } from '@compta/db';
import { setupTestApp } from '../helpers/app.js';
import { API, call } from '../helpers/api.js';
import { registerUser } from '../helpers/auth.js';
import {
  buildLoanPayload,
  buildPaidForMePayload,
  buildRepaymentPayload,
  buildTransactionPayload,
  createAccount,
  createActivity,
  createCategory,
  createLoan,
  createPaidForMe,
  listAccounts,
} from '../helpers/data.js';
import { failWritesTo } from '../helpers/db.js';

import type {
  ActivityReportResponse,
  AllDebtsResponse,
  AllTransactionResponse,
  RepayDebtBody,
} from '@compta/contracts';

describe('debts', () => {
  const ctx = setupTestApp();

  type Headers = Record<string, string>;

  const get = async (headers: Headers, path: string) =>
    (await call(ctx.app, { method: 'GET', url: `${API}/${path}`, headers })).json();
  const send = (
    headers: Headers,
    method: 'POST' | 'PUT' | 'DELETE',
    path: string,
    payload?: object,
  ) => call(ctx.app, { method, url: `${API}/${path}`, headers, payload });

  async function exportWorkbook(headers: Headers) {
    const { rawPayload } = await call(ctx.app, { method: 'GET', url: `${API}/export`, headers });
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(rawPayload as unknown as ExcelJS.Buffer);
    return workbook;
  }

  async function aUser(username = 'alice') {
    const { user, headers } = await registerUser(ctx.app, { username });
    const [wallet] = await listAccounts(ctx.app, headers);

    return {
      id: user.id,
      headers,
      wallet,
      debts: () => get(headers, 'debts') as Promise<AllDebtsResponse>,
      transactions: () => get(headers, 'transactions') as Promise<AllTransactionResponse>,
      report: () => get(headers, 'activities/report') as Promise<ActivityReportResponse>,
      repay: (debtId: string, overrides: Partial<RepayDebtBody> = {}) =>
        send(
          headers,
          'POST',
          `debts/${debtId}/repayments`,
          buildRepaymentPayload(wallet.id, overrides),
        ),
    };
  }

  it.each([
    { kind: 'lent', amount: -1000 },
    { kind: 'borrowed', amount: 1000 },
  ] as const)('saves money $kind as neither income nor expense', async ({ kind, amount }) => {
    const alice = await aUser();
    const payload = buildLoanPayload(alice.wallet.id, { kind, dueDate: '2026-03-01', note: 'Car' });

    const res = await send(alice.headers, 'POST', 'debts/loans', payload);

    expect(res.statusCode).toBe(201);
    expect(res.json()).toEqual({ ...payload, id: expect.any(String), repayments: [] });
    expect(await alice.debts()).toEqual([res.json()]);
    expect(await alice.transactions()).toEqual([
      expect.objectContaining({
        accountId: alice.wallet.id,
        debtId: res.json().id,
        type: 'debt',
        amount,
        description: 'Rakoto',
        lines: [],
      }),
    ]);
  });

  it('never lists a debt among the accounts or categories', async () => {
    const alice = await aUser();
    await createLoan(ctx.app, alice.headers, alice.wallet.id);

    expect(await listAccounts(ctx.app, alice.headers)).toEqual([alice.wallet]);
    expect(await get(alice.headers, 'categories')).toEqual([]);
  });

  it('saves a repayment with its interest, which is an expense', async () => {
    const alice = await aUser();
    const { id: categoryId } = await createCategory(ctx.app, alice.headers, { name: 'Interest' });
    const debt = await createLoan(ctx.app, alice.headers, alice.wallet.id);

    const res = await alice.repay(debt.id, { amount: 100, interest: 20, categoryId });

    expect(res.statusCode).toBe(204);
    expect((await alice.debts())[0].repayments).toEqual([
      {
        id: expect.any(String),
        accountId: alice.wallet.id,
        amount: 80,
        interest: 20,
        date: '2026-02-15',
      },
    ]);
    const repayment = (await alice.transactions()).filter(({ date }) => date === '2026-02-15');
    expect(repayment).toHaveLength(2);
    expect(repayment).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ type: 'debt', amount: -80, debtId: debt.id }),
        expect.objectContaining({
          type: 'expense',
          amount: 20,
          lines: [{ categoryId, amount: 20, description: null }],
          debtId: debt.id,
        }),
      ]),
    );
  });

  it('counts the interest on money lent as income', async () => {
    const alice = await aUser();
    const debt = await createLoan(ctx.app, alice.headers, alice.wallet.id, { kind: 'lent' });

    await alice.repay(debt.id, { amount: 1050, interest: 50 });

    const [{ repayments }] = await alice.debts();
    expect(repayments).toMatchObject([{ amount: 1000, interest: 50 }]);
    expect(await alice.transactions()).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ type: 'debt', amount: 1000 }),
        expect.objectContaining({ type: 'income', amount: 50 }),
      ]),
    );
  });

  it('counts an expense paid for me on the day of the purchase, not when repaid', async () => {
    const alice = await aUser();
    const { id: categoryId } = await createCategory(ctx.app, alice.headers);
    const { id: activityId } = await createActivity(ctx.app, alice.headers);

    const debt = await createPaidForMe(ctx.app, alice.headers, { categoryId, activityId });

    expect(debt).toMatchObject({ kind: 'paid_for_me', amount: 1000, activityId });
    expect(await alice.transactions()).toEqual([]);
    const report = await alice.report();
    expect(report).toHaveLength(2);
    expect(report).toEqual(
      expect.arrayContaining([
        { activityId, categoryId, type: 'expense', amount: 1000 },
        { activityId, categoryId: null, type: 'debt', amount: 1000 },
      ]),
    );

    await alice.repay(debt.id, { activityId, amount: 1000 });

    expect(await alice.transactions()).toMatchObject([{ type: 'debt', amount: -1000 }]);
    expect(await alice.report()).toEqual(
      expect.arrayContaining([
        { activityId, categoryId, type: 'expense', amount: 1000 },
        { activityId, categoryId: null, type: 'debt', amount: 0 },
      ]),
    );
  });

  it('reports the debts of a child in its parent too', async () => {
    const alice = await aUser();
    const parent = await createActivity(ctx.app, alice.headers, { name: 'Home' });
    const child = await createActivity(ctx.app, alice.headers, { parentId: parent.id });
    await createLoan(ctx.app, alice.headers, alice.wallet.id, { activityId: child.id });
    await createLoan(ctx.app, alice.headers, alice.wallet.id, {
      kind: 'lent',
      amount: 300,
      activityId: parent.id,
    });

    const report = await alice.report();

    expect(report).toHaveLength(2);
    expect(report).toEqual(
      expect.arrayContaining([
        { activityId: child.id, categoryId: null, type: 'debt', amount: 1000 },
        { activityId: parent.id, categoryId: null, type: 'debt', amount: 700 },
      ]),
    );
  });

  it('refuses to repay more than what is left, even twice at once', async () => {
    const alice = await aUser();
    const debt = await createLoan(ctx.app, alice.headers, alice.wallet.id);

    const responses = await Promise.all([
      alice.repay(debt.id, { amount: 600 }),
      alice.repay(debt.id, { amount: 600 }),
    ]);

    expect(responses.map((res) => res.statusCode).sort()).toEqual([204, 409]);
    expect(responses.find((res) => res.statusCode === 409)?.json().code).toBe('DEBT_OVERPAID');
    expect((await alice.debts())[0].repayments).toHaveLength(1);
    expect((await alice.repay(debt.id, { amount: 400 })).statusCode).toBe(204);
    expect((await alice.repay(debt.id, { amount: 1 })).statusCode).toBe(409);
  });

  it('refuses interest that leaves nothing to repay', async () => {
    const alice = await aUser();
    const debt = await createLoan(ctx.app, alice.headers, alice.wallet.id);

    const res = await alice.repay(debt.id, { amount: 100, interest: 100 });

    expect(res.statusCode).toBe(400);
    expect(res.json().code).toBe('INTEREST_TOO_HIGH');
  });

  it.each([
    { name: 'an unknown kind', overrides: { kind: 'given' } },
    { name: 'a paid for me kind', overrides: { kind: 'paid_for_me' } },
    { name: 'a blank name', overrides: { name: '  ' } },
    { name: 'a zero amount', overrides: { amount: 0 } },
    { name: 'an impossible due date', overrides: { dueDate: '2026-02-30' } },
    { name: 'a missing note', overrides: { note: undefined } },
  ])('rejects $name', async ({ overrides }) => {
    const { headers, wallet } = await aUser();

    const res = await send(headers, 'POST', 'debts/loans', {
      ...buildLoanPayload(wallet.id),
      ...overrides,
    });

    expect(res.statusCode).toBe(400);
    expect(res.json().code).toBe('VALIDATION_ERROR');
  });

  it("refuses another user's account, category and activity, and saves nothing", async () => {
    const alice = await aUser();
    const bob = await aUser('bob');
    const category = await createCategory(ctx.app, bob.headers);
    const activity = await createActivity(ctx.app, bob.headers);

    const attempts = [
      ['loans', buildLoanPayload(bob.wallet.id), 'ACCOUNT_NOT_FOUND'],
      [
        'loans',
        buildLoanPayload(alice.wallet.id, { activityId: activity.id }),
        'ACTIVITY_NOT_FOUND',
      ],
      ['paid-for-me', buildPaidForMePayload({ categoryId: category.id }), 'CATEGORY_NOT_FOUND'],
    ] as const;
    for (const [path, payload, code] of attempts) {
      const res = await send(alice.headers, 'POST', `debts/${path}`, payload);

      expect(res.statusCode).toBe(404);
      expect(res.json().code).toBe(code);
    }
    expect(await alice.debts()).toEqual([]);
  });

  it("never shows, changes, repays or deletes another user's debt", async () => {
    const alice = await aUser();
    const bob = await aUser('bob');
    const debt = await createLoan(ctx.app, bob.headers, bob.wallet.id);
    await bob.repay(debt.id);
    const before = await bob.debts();
    const details = { name: 'Mine', amount: 1, date: '2026-01-01', dueDate: null, note: null };

    expect(await alice.debts()).toEqual([]);
    for (const res of [
      await send(alice.headers, 'PUT', `debts/${debt.id}`, details),
      await send(alice.headers, 'DELETE', `debts/${debt.id}`),
      await alice.repay(debt.id),
      await send(
        alice.headers,
        'DELETE',
        `debts/${debt.id}/repayments/${before[0].repayments[0].id}`,
      ),
    ]) {
      expect(res.statusCode).toBe(404);
    }
    expect(await bob.debts()).toEqual(before);
  });

  it.each(['lent', 'borrowed'] as const)(
    'records money %s before the first records without moving any',
    async (kind) => {
      const alice = await aUser();
      const { id: activityId } = await createActivity(ctx.app, alice.headers);

      const debt = await createLoan(ctx.app, alice.headers, null, { kind, activityId });

      expect(debt).toMatchObject({ kind, amount: 1000, accountId: null });
      expect(await alice.transactions()).toEqual([]);
      expect(await alice.report()).toEqual([]);
      expect(await listAccounts(ctx.app, alice.headers)).toEqual([alice.wallet]);
      expect((await exportWorkbook(alice.headers)).worksheets.map(({ name }) => name)).toEqual([
        'Summary',
      ]);

      expect((await alice.repay(debt.id, { activityId })).statusCode).toBe(204);

      const amount = kind === 'lent' ? 400 : -400;
      expect(await alice.transactions()).toMatchObject([{ type: 'debt', amount }]);
      expect(await alice.report()).toEqual([
        { activityId, categoryId: null, type: 'debt', amount },
      ]);
    },
  );

  it('changes the amount, but never below what was repaid', async () => {
    const alice = await aUser();
    const loan = await createLoan(ctx.app, alice.headers, alice.wallet.id);
    const existing = await createLoan(ctx.app, alice.headers, null, { kind: 'lent' });
    const paidForMe = await createPaidForMe(ctx.app, alice.headers);
    await alice.repay(loan.id);
    const resize = (id: string, amount: number) =>
      send(alice.headers, 'PUT', `debts/${id}`, {
        name: 'Rakoto',
        amount,
        date: loan.date,
        dueDate: null,
        note: null,
      });

    const tooLow = await resize(loan.id, 399);
    expect(tooLow.statusCode).toBe(409);
    expect(tooLow.json().code).toBe('DEBT_AMOUNT_TOO_LOW');
    for (const { id } of [loan, existing, paidForMe]) {
      expect((await resize(id, 500)).statusCode).toBe(204);
    }

    expect((await alice.debts()).map(({ amount }) => amount)).toEqual([500, 500, 500]);
    expect((await alice.transactions()).map(({ amount }) => amount)).toEqual([-400, 500]);
    expect((await alice.repay(loan.id, { amount: 101 })).statusCode).toBe(409);
  });

  it('keeps the amount and date, but not the details, once its account is deleted', async () => {
    const alice = await aUser();
    const savings = await createAccount(ctx.app, alice.headers);
    const debt = await createLoan(ctx.app, alice.headers, savings.id);
    await send(alice.headers, 'DELETE', `accounts/${savings.id}`);
    const details = { name: 'Soa', amount: 1000, date: debt.date, dueDate: null, note: null };
    const update = (payload: object) => send(alice.headers, 'PUT', `debts/${debt.id}`, payload);

    expect((await update({ ...details, amount: 900 })).json().code).toBe('ACCOUNT_NOT_FOUND');
    expect((await update({ ...details, date: '2025-12-01' })).json().code).toBe(
      'ACCOUNT_NOT_FOUND',
    );
    expect((await update(details)).statusCode).toBe(204);
    expect(await alice.debts()).toEqual([{ ...debt, name: 'Soa' }]);
  });

  it('changes the name, due date and note', async () => {
    const alice = await aUser();
    const debt = await createLoan(ctx.app, alice.headers, alice.wallet.id);
    const details = {
      name: 'Soa',
      amount: 1000,
      date: debt.date,
      dueDate: '2026-06-01',
      note: 'Phone',
    };

    const res = await send(alice.headers, 'PUT', `debts/${debt.id}`, details);

    expect(res.statusCode).toBe(204);
    expect(await alice.debts()).toEqual([{ ...debt, ...details }]);
    expect(await alice.transactions()).toMatchObject([{ description: 'Soa' }]);
  });

  it('changes the date, but not the amounts or repayments', async () => {
    const alice = await aUser();
    const loan = await createLoan(ctx.app, alice.headers, alice.wallet.id);
    const existing = await createLoan(ctx.app, alice.headers, null);
    const paidForMe = await createPaidForMe(ctx.app, alice.headers);
    await alice.repay(loan.id, { interest: 20 });
    const before = await alice.debts();
    const transactions = await alice.transactions();
    const date = '2025-12-01';

    for (const { id, name, amount, dueDate, note } of [loan, existing, paidForMe]) {
      const payload = { name, amount, date, dueDate, note };
      expect((await send(alice.headers, 'PUT', `debts/${id}`, payload)).statusCode).toBe(204);
    }

    expect(await alice.debts()).toEqual(before.map((debt) => ({ ...debt, date })));
    const after = await alice.transactions();
    expect(after).toHaveLength(transactions.length);
    expect(after).toEqual(
      expect.arrayContaining(
        transactions.map((transaction) =>
          transaction.date === loan.date
            ? expect.objectContaining({ id: transaction.id, amount: transaction.amount, date })
            : transaction,
        ),
      ),
    );
  });

  it('deletes a repayment, but not the start of the debt', async () => {
    const alice = await aUser();
    const debt = await createLoan(ctx.app, alice.headers, alice.wallet.id);
    const [start] = await alice.transactions();
    await alice.repay(debt.id);
    const [{ repayments }] = await alice.debts();
    const remove = (id: string) =>
      send(alice.headers, 'DELETE', `debts/${debt.id}/repayments/${id}`);

    expect((await remove(start.id)).statusCode).toBe(404);
    expect((await remove(repayments[0].id)).statusCode).toBe(204);

    expect(await alice.debts()).toEqual([debt]);
    expect(await alice.transactions()).toEqual([start]);
  });

  it('keeps a repayment made from a deleted account', async () => {
    const alice = await aUser();
    const savings = await createAccount(ctx.app, alice.headers);
    const debt = await createLoan(ctx.app, alice.headers, alice.wallet.id);
    await alice.repay(debt.id, { accountId: savings.id });
    await send(alice.headers, 'DELETE', `accounts/${savings.id}`);
    const before = await alice.debts();

    const res = await send(
      alice.headers,
      'DELETE',
      `debts/${debt.id}/repayments/${before[0].repayments[0].id}`,
    );

    expect(res.statusCode).toBe(404);
    expect(before[0].repayments).toHaveLength(1);
    expect(await alice.debts()).toEqual(before);
  });

  it('is never changed or deleted as an ordinary transaction', async () => {
    const alice = await aUser();
    const debt = await createLoan(ctx.app, alice.headers, alice.wallet.id);
    await alice.repay(debt.id, { interest: 20 });
    const before = await alice.transactions();

    for (const { id } of before) {
      const payload = buildTransactionPayload(alice.wallet.id);
      for (const res of [
        await send(alice.headers, 'PUT', `transactions/${id}`, payload),
        await send(alice.headers, 'DELETE', `transactions/${id}`),
      ]) {
        expect(res.statusCode).toBe(404);
      }
    }
    expect(await alice.transactions()).toEqual(before);
  });

  it('deletes a debt with everything recorded for it', async () => {
    const alice = await aUser();
    const { id: activityId } = await createActivity(ctx.app, alice.headers);
    const debt = await createLoan(ctx.app, alice.headers, alice.wallet.id, { activityId });
    await alice.repay(debt.id, { activityId, interest: 20 });

    expect((await send(alice.headers, 'DELETE', `debts/${debt.id}`)).statusCode).toBe(204);

    expect(await alice.debts()).toEqual([]);
    expect(await alice.transactions()).toEqual([]);
    expect(await alice.report()).toEqual([]);
    expect((await alice.repay(debt.id)).json().code).toBe('DEBT_NOT_FOUND');
  });

  it('can still be repaid for its archived activity', async () => {
    const alice = await aUser();
    const { id: activityId } = await createActivity(ctx.app, alice.headers);
    const debt = await createLoan(ctx.app, alice.headers, alice.wallet.id, { activityId });
    const other = await createLoan(ctx.app, alice.headers, alice.wallet.id);
    await send(alice.headers, 'DELETE', `activities/${activityId}`);

    expect((await alice.repay(debt.id, { activityId })).statusCode).toBe(204);
    expect((await alice.repay(other.id, { activityId })).statusCode).toBe(404);
  });

  it('adds no debt when its entry cannot be saved', async () => {
    const alice = await aUser();
    await failWritesTo(ctx.app, 'entry_lines', 'INSERT');

    const res = await send(alice.headers, 'POST', 'debts/loans', buildLoanPayload(alice.wallet.id));

    expect(res.statusCode).toBe(500);
    expect(await ctx.app.db.select().from(debts)).toEqual([]);
  });

  it('is deleted with its user', async () => {
    const alice = await aUser();
    await createLoan(ctx.app, alice.headers, alice.wallet.id);

    await ctx.app.db.delete(users).where(eq(users.id, alice.id));

    expect(await ctx.app.db.select().from(debts)).toEqual([]);
  });

  it('is exported below the totals, and only changes the closing balance', async () => {
    const alice = await aUser();
    const debt = await createLoan(ctx.app, alice.headers, alice.wallet.id);
    await createPaidForMe(ctx.app, alice.headers, { name: 'Soa', amount: 300 });
    await alice.repay(debt.id, { amount: 100, interest: 20, date: '2026-01-20' });

    const workbook = await exportWorkbook(alice.headers);

    const sheet = workbook.getWorksheet('2026-01')!;
    const cells = (row: number) =>
      ['B', 'C', 'D', 'E'].map((column) => sheet.getCell(`${column}${row}`).value);
    expect([2, 3].map(cells)).toEqual([
      ['No activity', 'Soa', null, 300],
      ['No activity', 'Rakoto', null, 20],
    ]);
    expect([8, 9, 10].map(cells)).toEqual([
      ['Debt', 'Rakoto', 1000, null],
      ['Debt', 'Soa', 300, null],
      ['Debt', 'Rakoto', null, 80],
    ]);
    expect(workbook.getWorksheet('Summary')!.getCell('D2').value).toMatchObject({ result: 900 });
  });
});

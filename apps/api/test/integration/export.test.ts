import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import { setupTestApp } from '../helpers/app.js';
import { API, call } from '../helpers/api.js';
import { registerUser } from '../helpers/auth.js';
import {
  createAccount,
  createActivity,
  createTransaction,
  createTransfer,
  listAccounts,
} from '../helpers/data.js';

function summaryHeader(workbook: ExcelJS.Workbook) {
  return (workbook.getWorksheet('Summary')!.getRow(1).values as ExcelJS.CellValue[]).slice(1);
}

describe('export', () => {
  const ctx = setupTestApp();

  type Headers = Record<string, string>;
  const download = (headers?: Headers) =>
    call(ctx.app, { method: 'GET', url: `${API}/export`, headers });

  async function load(res: Awaited<ReturnType<typeof download>>) {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(res.rawPayload as unknown as ArrayBuffer);
    return workbook;
  }

  it('requires authentication', async () => {
    expect((await download()).statusCode).toBe(401);
  });

  it('returns an xlsx attachment with a Summary and one sheet per month', async () => {
    const alice = await registerUser(ctx.app, { username: 'alice' });
    const [personal] = await listAccounts(ctx.app, alice.headers);
    const savings = await createAccount(ctx.app, alice.headers, 'Savings');
    await createTransaction(ctx.app, alice.headers, personal.id, { date: '2026-01-15' });
    await createTransaction(ctx.app, alice.headers, savings.id, { date: '2026-03-02' });

    const res = await download(alice.headers);

    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toContain('spreadsheetml.sheet');
    expect(res.headers['content-disposition']).toMatch(/^attachment; filename="compta-.+\.xlsx"$/);
    expect(res.headers['cache-control']).toBe('no-store');

    const workbook = await load(res);
    expect(workbook.worksheets.map((s) => s.name)).toEqual(['Summary', '2026-01', '2026-03']);
  });

  it("never includes another user's data or deleted transactions", async () => {
    const alice = await registerUser(ctx.app, { username: 'alice' });
    const bob = await registerUser(ctx.app, { username: 'bob' });
    const [aliceAccount] = await listAccounts(ctx.app, alice.headers);
    const [bobAccount] = await listAccounts(ctx.app, bob.headers);
    await createTransaction(ctx.app, alice.headers, aliceAccount.id, { date: '2026-01-15' });
    await createTransaction(ctx.app, bob.headers, bobAccount.id, { date: '2025-06-15' });
    const gone = await createTransaction(ctx.app, alice.headers, aliceAccount.id, {
      date: '2026-02-15',
    });
    await call(ctx.app, {
      method: 'DELETE',
      url: `${API}/transactions/${gone.id}`,
      headers: alice.headers,
    });

    const workbook = await load(await download(alice.headers));

    expect(workbook.worksheets.map((s) => s.name)).toEqual(['Summary', '2026-01']);
  });

  it('has one section per activity, then the transactions without one', async () => {
    const alice = await registerUser(ctx.app, { username: 'alice' });
    const [personal] = await listAccounts(ctx.app, alice.headers);
    const savings = await createAccount(ctx.app, alice.headers, 'Savings');
    const garden = await createActivity(ctx.app, alice.headers, { name: 'Garden' });
    await createTransaction(ctx.app, alice.headers, personal.id);
    await createTransaction(ctx.app, alice.headers, personal.id, { activityId: garden.id });
    await createTransaction(ctx.app, alice.headers, savings.id, { activityId: garden.id });

    const workbook = await load(await download(alice.headers));

    const sheet = workbook.getWorksheet('2026-01')!;
    expect(sheet.getRow(1).values).toEqual([
      undefined,
      'Date',
      'Activity',
      'Description',
      'Income',
      'Expense',
    ]);
    expect([2, 3, 4, 5, 6].map((n) => sheet.getCell(`B${n}`).value)).toEqual([
      'Garden',
      'Garden',
      'Garden',
      'No activity',
      'No activity',
    ]);
    expect(summaryHeader(workbook)).toEqual([
      'Month',
      'Garden',
      'No activity',
      'Total',
      'Closing balance',
    ]);
  });

  it('has one row per line of a transaction, saying what it is for', async () => {
    const alice = await registerUser(ctx.app, { username: 'alice' });
    const [personal] = await listAccounts(ctx.app, alice.headers);
    await createTransaction(ctx.app, alice.headers, personal.id, {
      lines: [
        { categoryId: null, amount: 1000, description: null },
        { categoryId: null, amount: 200, description: 'Fees' },
      ],
    });

    const sheet = (await load(await download(alice.headers))).getWorksheet('2026-01')!;

    const rows = [2, 3].map((n) => [sheet.getCell(`C${n}`).value, sheet.getCell(`E${n}`).value]);
    expect(rows).toHaveLength(2);
    expect(rows).toEqual(
      expect.arrayContaining([
        ['Groceries', 1000],
        ['Groceries: Fees', 200],
      ]),
    );
  });

  it('exports the fees of a transfer as expenses, apart from it', async () => {
    const alice = await registerUser(ctx.app, { username: 'alice' });
    const [personal] = await listAccounts(ctx.app, alice.headers);
    const savings = await createAccount(ctx.app, alice.headers, 'Savings');
    await createTransfer(ctx.app, alice.headers, personal.id, savings.id, {
      amount: 1000,
      lines: [{ categoryId: null, amount: 200, description: 'Fees' }],
    });

    const workbook = await load(await download(alice.headers));

    const sheet = workbook.getWorksheet('2026-01')!;
    expect(sheet.getCell('C2').value).toBe('Savings: Fees');
    expect(sheet.getCell('E2').value).toBe(200);
    expect(workbook.getWorksheet('Summary')!.getCell('D2').result).toBe(-200);
  });

  it('has only the activities with transactions, archived or not', async () => {
    const alice = await registerUser(ctx.app, { username: 'alice' });
    const [personal] = await listAccounts(ctx.app, alice.headers);
    const parent = await createActivity(ctx.app, alice.headers, { name: 'Home' });
    const garden = await createActivity(ctx.app, alice.headers, {
      name: 'Garden',
      parentId: parent.id,
    });
    await createTransaction(ctx.app, alice.headers, personal.id, { activityId: garden.id });
    await call(ctx.app, {
      method: 'DELETE',
      url: `${API}/activities/${garden.id}`,
      headers: alice.headers,
    });

    const workbook = await load(await download(alice.headers));

    expect(summaryHeader(workbook)).toEqual(['Month', 'Garden', 'Total', 'Closing balance']);
  });

  it('leaves out a deleted account and its transactions', async () => {
    const alice = await registerUser(ctx.app, { username: 'alice' });
    const [personal] = await listAccounts(ctx.app, alice.headers);
    const savings = await createAccount(ctx.app, alice.headers, 'Savings');
    await createTransaction(ctx.app, alice.headers, personal.id, { date: '2026-01-15' });
    await createTransaction(ctx.app, alice.headers, savings.id, { date: '2026-03-02' });
    await call(ctx.app, {
      method: 'DELETE',
      url: `${API}/accounts/${savings.id}`,
      headers: alice.headers,
    });

    const workbook = await load(await download(alice.headers));

    expect(workbook.worksheets.map((s) => s.name)).toEqual(['Summary', '2026-01']);
  });

  it('has opening balances and transfers, which only change the closing balance', async () => {
    const alice = await registerUser(ctx.app, { username: 'alice' });
    const [personal] = await listAccounts(ctx.app, alice.headers);
    const savings = await createAccount(ctx.app, alice.headers, 'Savings', {
      amount: 5000,
      date: '2026-01-01',
    });
    const closed = await createAccount(ctx.app, alice.headers, 'Closed');
    await createTransaction(ctx.app, alice.headers, personal.id, { amount: 300 });
    await createTransfer(ctx.app, alice.headers, savings.id, personal.id, { amount: 1000 });
    await createTransfer(ctx.app, alice.headers, savings.id, closed.id, { amount: 200 });
    await call(ctx.app, {
      method: 'DELETE',
      url: `${API}/accounts/${closed.id}`,
      headers: alice.headers,
    });

    const workbook = await load(await download(alice.headers));

    const sheet = workbook.getWorksheet('2026-01')!;
    const cells = (row: number) =>
      ['B', 'C', 'D', 'E'].map((column) => sheet.getCell(`${column}${row}`).value);
    expect(sheet.getCell('E5').value).toMatchObject({ result: 300 });
    expect([7, 8, 9].map(cells)).toEqual([
      ['Opening balance', 'Savings', 5000, null],
      ['Transfer', 'Savings → Personal: Savings', 1000, 1000],
      ['Transfer', 'Savings → Closed: Savings', null, 200],
    ]);
    // -300 spent, 5 000 to start with, 200 gone to a deleted account
    expect(workbook.getWorksheet('Summary')!.getCell('D2').value).toMatchObject({ result: 4500 });
  });
});

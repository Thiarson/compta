import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import { setupTestApp } from '../helpers/app.js';
import { API, call } from '../helpers/api.js';
import { registerUser } from '../helpers/auth.js';
import {
  createAccount,
  createActivity,
  createCategory,
  createTransaction,
  listAccounts,
} from '../helpers/data.js';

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

  it('names the category of each transaction, archived or not', async () => {
    const alice = await registerUser(ctx.app, { username: 'alice' });
    const [personal] = await listAccounts(ctx.app, alice.headers);
    const { id: categoryId } = await createCategory(ctx.app, alice.headers, { name: 'Food' });
    await createTransaction(ctx.app, alice.headers, personal.id, { categoryId });
    await createTransaction(ctx.app, alice.headers, personal.id);
    await call(ctx.app, {
      method: 'DELETE',
      url: `${API}/categories/${categoryId}`,
      headers: alice.headers,
    });

    const sheet = (await load(await download(alice.headers))).getWorksheet('2026-01')!;

    expect(['C1', 'C2', 'C3'].map((cell) => sheet.getCell(cell).value)).toEqual([
      'Category',
      'Food',
      'Uncategorized',
    ]);
  });

  it('names the activity of each transaction', async () => {
    const alice = await registerUser(ctx.app, { username: 'alice' });
    const [personal] = await listAccounts(ctx.app, alice.headers);
    const { id: activityId } = await createActivity(ctx.app, alice.headers, { name: 'Garden' });
    await createTransaction(ctx.app, alice.headers, personal.id, { activityId });
    await createTransaction(ctx.app, alice.headers, personal.id);

    const sheet = (await load(await download(alice.headers))).getWorksheet('2026-01')!;

    expect(['D1', 'D2', 'D3'].map((cell) => sheet.getCell(cell).value)).toEqual([
      'Activity',
      'Garden',
      null,
    ]);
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
    expect(workbook.getWorksheet('Summary')!.getRow(1).values).not.toContain('Savings');
  });
});

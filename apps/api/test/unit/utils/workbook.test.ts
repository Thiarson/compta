import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import { buildWorkbook } from '../../../src/utils/workbook.js';

import type { ExportTransaction } from '../../../src/utils/workbook.js';

async function read(buffer: Buffer) {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer as unknown as ArrayBuffer);
  return workbook;
}

function row(workbook: ExcelJS.Workbook, sheet: string, rowNumber: number) {
  const ws = workbook.getWorksheet(sheet)!;
  return Array.from({ length: ws.columnCount }, (_, i) => {
    const value = ws.getRow(rowNumber).getCell(i + 1).value;
    return value && typeof value === 'object' && 'result' in value ? value.result : value;
  });
}

const tx = (overrides: Partial<ExportTransaction>): ExportTransaction => ({
  accountId: 'a1',
  categoryName: null,
  activityName: null,
  type: 'expense',
  amount: 100,
  description: 'Groceries',
  date: '2026-01-15',
  ...overrides,
});

describe('buildWorkbook', () => {
  const accounts = [
    { id: 'a1', name: 'Personal' },
    { id: 'a2', name: 'Savings' },
  ];

  it('has only a Summary sheet when there are no transactions', async () => {
    const workbook = await read(await buildWorkbook(accounts, []));

    expect(workbook.worksheets.map((s) => s.name)).toEqual(['Summary']);
    expect(row(workbook, 'Summary', 1)).toEqual([
      'Month',
      'Personal',
      'Savings',
      'Total',
      'Closing balance',
    ]);
  });

  it('puts income before expenses on the same date, keeping the order otherwise', async () => {
    const workbook = await read(
      await buildWorkbook(accounts, [
        tx({ description: 'Rent', date: '2026-01-03' }),
        tx({ description: 'Coffee', date: '2026-01-03' }),
        tx({ type: 'income', description: 'Salary', date: '2026-01-03' }),
        tx({ type: 'income', description: 'Earlier', date: '2026-01-02' }),
      ]),
    );

    const descriptions = [2, 3, 4, 5].map((n) => row(workbook, '2026-01', n)[4]);
    expect(descriptions).toEqual(['Earlier', 'Salary', 'Rent', 'Coffee']);
  });

  it('creates one sheet per month, oldest first', async () => {
    const workbook = await read(
      await buildWorkbook(accounts, [
        tx({ date: '2026-02-10' }),
        tx({ date: '2026-01-31' }),
        tx({ date: '2026-03-01' }),
      ]),
    );

    expect(workbook.worksheets.map((s) => s.name)).toEqual([
      'Summary',
      '2026-01',
      '2026-02',
      '2026-03',
    ]);
  });

  it('groups a month by account, by date, with a subtotal after each account', async () => {
    const workbook = await read(
      await buildWorkbook(accounts, [
        tx({
          accountId: 'a2',
          type: 'income',
          amount: 500,
          description: 'Deposit',
          date: '2026-01-02',
        }),
        tx({ type: 'income', amount: 1000, description: 'Salary', date: '2026-01-05' }),
        tx({
          amount: 300,
          categoryName: 'Food',
          activityName: 'Garden',
          description: 'Rent',
          date: '2026-01-03',
        }),
      ]),
    );
    const d = (day: string) => new Date(`${day}T00:00:00Z`);

    expect(row(workbook, '2026-01', 1)).toEqual([
      'Date',
      'Account',
      'Category',
      'Activity',
      'Description',
      'Income',
      'Expense',
    ]);
    expect(row(workbook, '2026-01', 2)).toEqual([
      d('2026-01-03'),
      'Personal',
      'Food',
      'Garden',
      'Rent',
      null,
      300,
    ]);
    expect(row(workbook, '2026-01', 3)).toEqual([
      d('2026-01-05'),
      'Personal',
      'Uncategorized',
      null,
      'Salary',
      1000,
      null,
    ]);
    expect(row(workbook, '2026-01', 4)).toEqual([null, 'Personal', null, null, 'Total', 1000, 300]);
    expect(row(workbook, '2026-01', 5)).toEqual([
      d('2026-01-02'),
      'Savings',
      'Uncategorized',
      null,
      'Deposit',
      500,
      null,
    ]);
    // exceljs doesn't store a cached result of 0, so Savings' expense subtotal is a bare formula
    expect(row(workbook, '2026-01', 6)).toEqual([
      null,
      'Savings',
      null,
      null,
      'Total',
      500,
      expect.objectContaining({ formula: 'SUBTOTAL(109,G5:G5)' }),
    ]);
  });

  it('adds filter-aware subtotals and a grand total that does not count them twice', async () => {
    const workbook = await read(
      await buildWorkbook(accounts, [
        tx({ type: 'income', amount: 1000 }),
        tx({ amount: 300 }),
        tx({ accountId: 'a2', type: 'income', amount: 500 }),
      ]),
    );
    const sheet = workbook.getWorksheet('2026-01')!;

    expect(sheet.getCell('F4').value).toEqual({ formula: 'SUBTOTAL(109,F2:F3)', result: 1000 });
    expect(sheet.getCell('G4').value).toEqual({ formula: 'SUBTOTAL(109,G2:G3)', result: 300 });
    // rows 2-3 and 5 are transactions, 4 and 6 are subtotals, 7 is blank
    expect(row(workbook, '2026-01', 8)).toEqual([null, null, null, null, 'Grand total', 1500, 300]);
    expect(sheet.getCell('F8').value).toEqual({ formula: 'SUBTOTAL(109,F2:F6)', result: 1500 });
    expect(sheet.autoFilter).toBe('A1:G6');
  });

  it('leaves out accounts with no transactions that month', async () => {
    const workbook = await read(
      await buildWorkbook(accounts, [tx({}), tx({ accountId: 'a2', date: '2026-02-01' })]),
    );

    // header, one transaction, one subtotal, blank, grand total
    expect(workbook.getWorksheet('2026-01')!.rowCount).toBe(5);
    expect(row(workbook, '2026-01', 3)[1]).toBe('Personal');
    expect(row(workbook, '2026-02', 3)[1]).toBe('Savings');
  });

  it('summarises each month and account from the subtotals, with a running closing balance', async () => {
    const workbook = await read(
      await buildWorkbook(accounts, [
        tx({ type: 'income', amount: 1000, date: '2026-01-05' }),
        tx({ amount: 300, date: '2026-01-06' }),
        tx({ accountId: 'a2', type: 'income', amount: 500, date: '2026-02-01' }),
        tx({ amount: 100, date: '2026-02-02' }),
      ]),
    );

    expect(row(workbook, 'Summary', 2)).toEqual(['2026-01', 700, 0, 700, 700]);
    expect(row(workbook, 'Summary', 3)).toEqual(['2026-02', -100, 500, 400, 1100]);

    // Personal in January points at its subtotal row (rows 2-3 are data, 4 is the subtotal)
    expect(workbook.getWorksheet('Summary')!.getCell('B2').value).toEqual({
      formula: "'2026-01'!F4-'2026-01'!G4",
      result: 700,
    });
  });

  it('hides a repeated date and account name within an account, keeping the values', async () => {
    const workbook = await read(
      await buildWorkbook(accounts, [
        tx({ date: '2026-01-03' }),
        tx({ date: '2026-01-03' }),
        tx({ date: '2026-01-05' }),
        tx({ accountId: 'a2', date: '2026-01-03' }),
      ]),
    );
    const sheet = workbook.getWorksheet('2026-01')!;

    // Personal: rows 2-4 are data, 5 is its subtotal. Savings: row 6 is data, 7 its subtotal.
    // (ExcelJS fills this in when reading but leaves it out of its types)
    const { conditionalFormattings } = sheet as unknown as {
      conditionalFormattings: { ref: string; rules: { formulae?: string[] }[] }[];
    };
    const hidden = Object.fromEntries(
      conditionalFormattings.map((cf) => [cf.ref, cf.rules[0].formulae?.[0]]),
    );
    expect(hidden).toEqual({
      'A3:A4': 'A3=A2',
      'B3:B5': 'B3=B2',
      'B7:B7': 'B7=B6',
    });
    expect(row(workbook, '2026-01', 3).slice(0, 2)).toEqual([expect.any(Date), 'Personal']);
  });

  it('stores text starting with "=" as text, never as a formula', async () => {
    const workbook = await read(await buildWorkbook(accounts, [tx({ description: '=1+1' })]));

    const cell = workbook.getWorksheet('2026-01')!.getCell('E2');
    expect(cell.type).toBe(ExcelJS.ValueType.String);
    expect(cell.value).toBe('=1+1');
  });
});

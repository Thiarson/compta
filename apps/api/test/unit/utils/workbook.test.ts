import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import { buildWorkbook } from '../../../src/utils/workbook.js';

import type { ExportMovement, ExportTransaction } from '../../../src/utils/workbook.js';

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
  activityId: 'a1',
  type: 'expense',
  amount: 100,
  description: 'Groceries',
  date: '2026-01-15',
  ...overrides,
});

const movement = (overrides: Partial<ExportMovement>): ExportMovement => ({
  kind: 'Transfer',
  moneyIn: 100,
  moneyOut: 100,
  description: 'Cash → Bank: Savings',
  date: '2026-01-15',
  ...overrides,
});

describe('buildWorkbook', () => {
  const activities = [
    { id: 'a1', name: 'Garden' },
    { id: null, name: 'No activity' },
  ];
  const build = (transactions: ExportTransaction[], movements: ExportMovement[] = []) =>
    buildWorkbook(activities, transactions, movements);

  it('has only a Summary sheet when there are no transactions', async () => {
    const workbook = await read(await build([]));

    expect(workbook.worksheets.map((s) => s.name)).toEqual(['Summary']);
    expect(row(workbook, 'Summary', 1)).toEqual([
      'Month',
      'Garden',
      'No activity',
      'Total',
      'Closing balance',
    ]);
  });

  it('puts income before expenses on the same date, keeping the order otherwise', async () => {
    const workbook = await read(
      await build([
        tx({ description: 'Rent', date: '2026-01-03' }),
        tx({ description: 'Coffee', date: '2026-01-03' }),
        tx({ type: 'income', description: 'Salary', date: '2026-01-03' }),
        tx({ type: 'income', description: 'Earlier', date: '2026-01-02' }),
      ]),
    );

    const descriptions = [2, 3, 4, 5].map((n) => row(workbook, '2026-01', n)[2]);
    expect(descriptions).toEqual(['Earlier', 'Salary', 'Rent', 'Coffee']);
  });

  it('creates one sheet per month, oldest first', async () => {
    const workbook = await read(
      await build([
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

  it('groups a month by activity, by date, with a subtotal after each activity', async () => {
    const workbook = await read(
      await build([
        tx({
          activityId: null,
          type: 'income',
          amount: 500,
          description: 'Deposit',
          date: '2026-01-02',
        }),
        tx({ type: 'income', amount: 1000, description: 'Salary', date: '2026-01-05' }),
        tx({ amount: 300, description: 'Rent', date: '2026-01-03' }),
      ]),
    );
    const d = (day: string) => new Date(`${day}T00:00:00Z`);

    expect(row(workbook, '2026-01', 1)).toEqual([
      'Date',
      'Activity',
      'Description',
      'Income',
      'Expense',
    ]);
    expect(row(workbook, '2026-01', 2)).toEqual([d('2026-01-03'), 'Garden', 'Rent', null, 300]);
    expect(row(workbook, '2026-01', 3)).toEqual([d('2026-01-05'), 'Garden', 'Salary', 1000, null]);
    expect(row(workbook, '2026-01', 4)).toEqual([null, 'Garden', 'Total', 1000, 300]);
    expect(row(workbook, '2026-01', 5)).toEqual([
      d('2026-01-02'),
      'No activity',
      'Deposit',
      500,
      null,
    ]);
    // exceljs doesn't store a cached result of 0, so this expense subtotal is a bare formula
    expect(row(workbook, '2026-01', 6)).toEqual([
      null,
      'No activity',
      'Total',
      500,
      expect.objectContaining({ formula: 'SUBTOTAL(109,E5:E5)' }),
    ]);
  });

  it('adds filter-aware subtotals and a grand total that does not count them twice', async () => {
    const workbook = await read(
      await build([
        tx({ type: 'income', amount: 1000 }),
        tx({ amount: 300 }),
        tx({ activityId: null, type: 'income', amount: 500 }),
      ]),
    );
    const sheet = workbook.getWorksheet('2026-01')!;

    expect(sheet.getCell('D4').value).toEqual({ formula: 'SUBTOTAL(109,D2:D3)', result: 1000 });
    expect(sheet.getCell('E4').value).toEqual({ formula: 'SUBTOTAL(109,E2:E3)', result: 300 });
    // rows 2-3 and 5 are transactions, 4 and 6 are subtotals, 7 is blank
    expect(row(workbook, '2026-01', 8)).toEqual([null, null, 'Grand total', 1500, 300]);
    expect(sheet.getCell('D8').value).toEqual({ formula: 'SUBTOTAL(109,D2:D6)', result: 1500 });
    expect(sheet.autoFilter).toBe('A1:E6');
  });

  it('leaves out activities with no transactions that month', async () => {
    const workbook = await read(
      await build([tx({}), tx({ activityId: null, date: '2026-02-01' })]),
    );

    // header, one transaction, one subtotal, blank, grand total
    expect(workbook.getWorksheet('2026-01')!.rowCount).toBe(5);
    expect(row(workbook, '2026-01', 3)[1]).toBe('Garden');
    expect(row(workbook, '2026-02', 3)[1]).toBe('No activity');
  });

  it('summarises each month and activity from the subtotals, with a running closing balance', async () => {
    const workbook = await read(
      await build([
        tx({ type: 'income', amount: 1000, date: '2026-01-05' }),
        tx({ amount: 300, date: '2026-01-06' }),
        tx({ activityId: null, type: 'income', amount: 500, date: '2026-02-01' }),
        tx({ amount: 100, date: '2026-02-02' }),
      ]),
    );

    expect(row(workbook, 'Summary', 2)).toEqual(['2026-01', 700, 0, 700, 700]);
    expect(row(workbook, 'Summary', 3)).toEqual(['2026-02', -100, 500, 400, 1100]);

    // Garden in January points at its subtotal row (rows 2-3 are data, 4 is the subtotal)
    expect(workbook.getWorksheet('Summary')!.getCell('B2').value).toEqual({
      formula: "'2026-01'!D4-'2026-01'!E4",
      result: 700,
    });
  });

  it('lists opening balances and transfers below the grand total, out of every total', async () => {
    const workbook = await read(
      await build(
        [tx({ type: 'income', amount: 1000 })],
        [
          movement({}),
          movement({
            kind: 'Opening balance',
            moneyIn: 5000,
            moneyOut: 0,
            description: 'Cash',
            date: '2026-01-01',
          }),
        ],
      ),
    );
    const sheet = workbook.getWorksheet('2026-01')!;
    const d = (day: string) => new Date(`${day}T00:00:00Z`);

    expect(row(workbook, '2026-01', 5).slice(2, 4)).toEqual(['Grand total', 1000]);
    expect(sheet.getCell('D5').value).toMatchObject({ formula: 'SUBTOTAL(109,D2:D3)' });
    expect(sheet.autoFilter).toBe('A1:E3');
    expect([7, 8, 9].map((n) => row(workbook, '2026-01', n))).toEqual([
      [d('2026-01-01'), 'Opening balance', 'Cash', 5000, null],
      [d('2026-01-15'), 'Transfer', 'Cash → Bank: Savings', 100, 100],
      [null, null, 'Total, not income or expense', 5100, 100],
    ]);
  });

  it('counts opening balances in the closing balance only', async () => {
    const workbook = await read(
      await build(
        [tx({ amount: 300, date: '2026-02-01' })],
        [movement({ moneyIn: 5000, moneyOut: 0, date: '2026-01-01' })],
      ),
    );
    const summary = workbook.getWorksheet('Summary')!;

    expect(row(workbook, 'Summary', 2)).toEqual(['2026-01', 0, 0, expect.anything(), 5000]);
    expect(row(workbook, 'Summary', 3)).toEqual(['2026-02', -300, 0, -300, 4700]);
    expect(summary.getCell('E2').value).toMatchObject({
      formula: "D2+'2026-01'!D6-'2026-01'!E6",
    });
    expect(summary.getCell('E3').value).toMatchObject({ formula: 'E2+D3' });
  });

  it('has no circular total when there is an opening balance but no activity', async () => {
    const workbook = await read(await buildWorkbook([], [], [movement({ moneyOut: 0 })]));

    expect(row(workbook, 'Summary', 2)).toEqual(['2026-01', 0, 100]);
  });

  it('hides a repeated date and activity name within an activity, keeping the values', async () => {
    const workbook = await read(
      await build([
        tx({ date: '2026-01-03' }),
        tx({ date: '2026-01-03' }),
        tx({ date: '2026-01-05' }),
        tx({ activityId: null, date: '2026-01-03' }),
      ]),
    );
    const sheet = workbook.getWorksheet('2026-01')!;

    // Garden: rows 2-4 are data, 5 is its subtotal. No activity: row 6 is data, 7 its subtotal.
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
    expect(row(workbook, '2026-01', 3).slice(0, 2)).toEqual([expect.any(Date), 'Garden']);
  });

  it('stores text starting with "=" as text, never as a formula', async () => {
    const workbook = await read(await build([tx({ description: '=1+1' })]));

    const cell = workbook.getWorksheet('2026-01')!.getCell('C2');
    expect(cell.type).toBe(ExcelJS.ValueType.String);
    expect(cell.value).toBe('=1+1');
  });
});

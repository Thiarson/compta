import ExcelJS from 'exceljs';

export const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

export interface ExportActivity {
  id: string | null; // null groups the transactions without an activity
  name: string;
}

export interface ExportTransaction {
  activityId: string | null;
  type: 'income' | 'expense';
  amount: number;
  description: string | null;
  date: string; // YYYY-MM-DD
}

/** Money that is neither income nor expense: an opening balance, a transfer or a debt. */
export interface ExportMovement {
  kind: string;
  moneyIn: number;
  moneyOut: number;
  description: string;
  date: string; // YYYY-MM-DD
}

const MONEY_FORMAT = '#,##0';
const DATE_FORMAT = 'yyyy-mm-dd';
const TOTAL_FILL: ExcelJS.Fill = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FFF2F2F2' },
};

// Rows of the subtotals in a month sheet, so the Summary can point at them
interface SubtotalRows {
  activities: Map<string | null, number>;
  movements?: number;
}

/**
 * A "Summary" sheet (balance per month and activity) followed by one sheet per month (oldest first).
 * A month sheet has one section per activity, with its transactions by date and a subtotal row.
 * Opening balances, transfers and debts come below its grand total: they only count in the closing balance.
 */
export async function buildWorkbook(
  activities: ExportActivity[],
  transactions: ExportTransaction[],
  movements: ExportMovement[],
) {
  const months = groupByMonth(transactions, movements);
  const workbook = new ExcelJS.Workbook();

  // Created first so it is the first tab. Its formulas point at the month sheets below.
  const summary = workbook.addWorksheet('Summary');

  const subtotalRows = new Map<string, SubtotalRows>();
  for (const [month, content] of months) {
    subtotalRows.set(month, addMonthSheet(workbook, month, content, activities));
  }

  fillSummary(summary, activities, months, subtotalRows);

  return Buffer.from(await workbook.xlsx.writeBuffer());
}

function addMonthSheet(
  workbook: ExcelJS.Workbook,
  month: string,
  { transactions: rows, movements }: MonthContent,
  activities: ExportActivity[],
) {
  const sheet = workbook.addWorksheet(month);
  sheet.columns = [{ width: 12 }, { width: 24 }, { width: 40 }, { width: 14 }, { width: 14 }];
  writeRow(sheet, 1, ['Date', 'Activity', 'Description', 'Income', 'Expense']).font = {
    bold: true,
  };
  sheet.views = [{ state: 'frozen', ySplit: 1 }];

  const subtotalRows: SubtotalRows = { activities: new Map() };
  let row = 1;
  let rules = 0; // conditional-format priorities must be unique within a sheet

  for (const activity of activities) {
    const own = rows.filter((t) => t.activityId === activity.id);
    if (own.length === 0) continue;

    const first = row + 1;
    for (const t of own) {
      row += 1;
      writeRow(sheet, row, [
        toCellDate(t.date),
        activity.name,
        t.description ?? '',
        t.type === 'income' ? t.amount : null,
        t.type === 'expense' ? t.amount : null,
      ]);
    }

    // The activity name stays in the row so a filter on Activity keeps the subtotal
    row += 1;
    writeTotalRow(sheet, row, activity.name, 'Total', first, row - 1, totalsOf(own));
    subtotalRows.activities.set(activity.id, row);

    // Show each date and the activity name once; the values stay in the cells for filters
    hideRepeats(sheet, 'A', first, row - 1, (rules += 1));
    hideRepeats(sheet, 'B', first, row, (rules += 1));
  }

  const lastRow = row;
  sheet.autoFilter = `A1:E${lastRow}`;

  // SUBTOTAL skips other SUBTOTALs, so the sections aren't counted twice
  const grandTotalRow = lastRow + 2;
  writeTotalRow(sheet, grandTotalRow, null, 'Grand total', 2, lastRow, totalsOf(rows));

  if (movements.length > 0) {
    subtotalRows.movements = writeMovements(sheet, grandTotalRow + 2, movements);
  }

  return subtotalRows;
}

function writeMovements(sheet: ExcelJS.Worksheet, first: number, movements: ExportMovement[]) {
  movements.forEach((movement, i) => {
    writeRow(sheet, first + i, [
      toCellDate(movement.date),
      movement.kind,
      movement.description,
      movement.moneyIn || null,
      movement.moneyOut || null,
    ]);
  });

  const totalRow = first + movements.length;
  const label = 'Total, not income or expense';
  writeTotalRow(sheet, totalRow, null, label, first, totalRow - 1, movementTotals(movements));

  return totalRow;
}

function toCellDate(date: string) {
  return new Date(`${date}T00:00:00Z`);
}

function writeTotalRow(
  sheet: ExcelJS.Worksheet,
  row: number,
  activity: string | null,
  label: string,
  first: number,
  last: number,
  { moneyIn, moneyOut }: Totals,
) {
  // SUBTOTAL ignores rows hidden by the filter, so totals follow it
  const total = writeRow(sheet, row, [
    null,
    activity,
    label,
    { formula: `SUBTOTAL(109,D${first}:D${last})`, result: moneyIn },
    { formula: `SUBTOTAL(109,E${first}:E${last})`, result: moneyOut },
  ]);

  total.font = { bold: true };
  total.fill = TOTAL_FILL;
}

function writeRow(sheet: ExcelJS.Worksheet, rowNumber: number, values: ExcelJS.CellValue[]) {
  const row = sheet.getRow(rowNumber);
  row.values = values;
  row.getCell(1).numFmt = DATE_FORMAT;
  row.getCell(4).numFmt = MONEY_FORMAT;
  row.getCell(5).numFmt = MONEY_FORMAT;
  return row;
}

function hideRepeats(
  sheet: ExcelJS.Worksheet,
  column: 'A' | 'B',
  first: number,
  last: number,
  priority: number,
) {
  if (last <= first) return;

  sheet.addConditionalFormatting({
    ref: `${column}${first + 1}:${column}${last}`,
    rules: [
      {
        type: 'expression',
        priority,
        formulae: [`${column}${first + 1}=${column}${first}`],
        style: { font: { color: { argb: 'FFFFFFFF' } } },
      },
    ],
  });
}

function fillSummary(
  sheet: ExcelJS.Worksheet,
  activities: ExportActivity[],
  months: Map<string, MonthContent>,
  subtotalRows: Map<string, SubtotalRows>,
) {
  const firstActivityCol = 2;
  const totalCol = firstActivityCol + activities.length;
  const closingCol = totalCol + 1;

  sheet.getRow(1).values = ['Month', ...activities.map((a) => a.name), 'Total', 'Closing balance'];
  sheet.getRow(1).font = { bold: true };
  sheet.getColumn(1).width = 12;
  for (let col = 2; col <= closingCol; col++) {
    sheet.getColumn(col).width = 18;
    sheet.getColumn(col).numFmt = MONEY_FORMAT;
  }
  sheet.views = [{ state: 'frozen', ySplit: 1 }];

  const letter = (col: number) => sheet.getColumn(col).letter;
  let closing = 0;
  let row = 1;

  for (const [month, { transactions, movements }] of months) {
    row += 1;
    let monthTotal = 0;

    sheet.getCell(row, 1).value = month;

    activities.forEach((activity, i) => {
      const own = transactions.filter((t) => t.activityId === activity.id);
      const balance = netOf(totalsOf(own));
      const subtotal = subtotalRows.get(month)?.activities.get(activity.id);

      sheet.getCell(row, firstActivityCol + i).value = subtotal
        ? { formula: netFormula(month, subtotal), result: balance }
        : 0;
      monthTotal += balance;
    });

    const movementsRow = subtotalRows.get(month)?.movements;
    const movementsTerm = movementsRow ? `+${netFormula(month, movementsRow)}` : '';
    closing += monthTotal + netOf(movementTotals(movements));
    sheet.getCell(row, totalCol).value =
      activities.length > 0
        ? {
            formula: `SUM(${letter(firstActivityCol)}${row}:${letter(totalCol - 1)}${row})`,
            result: monthTotal,
          }
        : 0;
    sheet.getCell(row, closingCol).value = {
      formula:
        (row === 2 ? '' : `${letter(closingCol)}${row - 1}+`) +
        `${letter(totalCol)}${row}${movementsTerm}`,
      result: closing,
    };
  }
}

interface MonthContent {
  transactions: ExportTransaction[];
  movements: ExportMovement[];
}

function groupByMonth(transactions: ExportTransaction[], movements: ExportMovement[]) {
  const monthOf = ({ date }: { date: string }) => date.slice(0, 7);
  const names = [...new Set([...transactions, ...movements].map(monthOf))].sort();

  // Same-day income comes before expenses; otherwise the order they came in is kept
  const sortedTransactions = transactions.toSorted(
    (a, b) => a.date.localeCompare(b.date) || kindOrder(a) - kindOrder(b),
  );
  const sortedMovements = movements.toSorted((a, b) => a.date.localeCompare(b.date));

  return new Map<string, MonthContent>(
    names.map((name) => [
      name,
      {
        transactions: sortedTransactions.filter((t) => monthOf(t) === name),
        movements: sortedMovements.filter((movement) => monthOf(movement) === name),
      },
    ]),
  );
}

function kindOrder(t: ExportTransaction) {
  return t.type === 'income' ? 0 : 1;
}

interface Totals {
  moneyIn: number;
  moneyOut: number;
}

function totalsOf(transactions: ExportTransaction[]): Totals {
  const sum = (type: ExportTransaction['type']) =>
    transactions.filter((t) => t.type === type).reduce((total, t) => total + t.amount, 0);

  return { moneyIn: sum('income'), moneyOut: sum('expense') };
}

function movementTotals(movements: ExportMovement[]): Totals {
  return {
    moneyIn: movements.reduce((total, movement) => total + movement.moneyIn, 0),
    moneyOut: movements.reduce((total, movement) => total + movement.moneyOut, 0),
  };
}

function netOf({ moneyIn, moneyOut }: Totals) {
  return moneyIn - moneyOut;
}

function netFormula(month: string, row: number) {
  return `'${month}'!D${row}-'${month}'!E${row}`;
}

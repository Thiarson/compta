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

const MONEY_FORMAT = '#,##0';
const DATE_FORMAT = 'yyyy-mm-dd';
const TOTAL_FILL: ExcelJS.Fill = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FFF2F2F2' },
};

// Row of each activity's subtotal in a month sheet, so the Summary can point at it
type SubtotalRows = Map<string | null, number>;

/**
 * A "Summary" sheet (balance per month and activity) followed by one sheet per month (oldest first).
 * A month sheet has one section per activity, with its transactions by date and a subtotal row.
 */
export async function buildWorkbook(
  activities: ExportActivity[],
  transactions: ExportTransaction[],
) {
  const months = groupByMonth(transactions);
  const workbook = new ExcelJS.Workbook();

  // Created first so it is the first tab. Its formulas point at the month sheets below.
  const summary = workbook.addWorksheet('Summary');

  const subtotalRows = new Map<string, SubtotalRows>();
  for (const [month, rows] of months) {
    subtotalRows.set(month, addMonthSheet(workbook, month, rows, activities));
  }

  fillSummary(summary, activities, months, subtotalRows);

  return Buffer.from(await workbook.xlsx.writeBuffer());
}

function addMonthSheet(
  workbook: ExcelJS.Workbook,
  month: string,
  rows: ExportTransaction[],
  activities: ExportActivity[],
) {
  const sheet = workbook.addWorksheet(month);
  sheet.columns = [{ width: 12 }, { width: 24 }, { width: 40 }, { width: 14 }, { width: 14 }];
  writeRow(sheet, 1, ['Date', 'Activity', 'Description', 'Income', 'Expense']).font = {
    bold: true,
  };
  sheet.views = [{ state: 'frozen', ySplit: 1 }];

  const subtotalRows: SubtotalRows = new Map();
  let row = 1;
  let rules = 0; // conditional-format priorities must be unique within a sheet

  for (const activity of activities) {
    const own = rows.filter((t) => t.activityId === activity.id);
    if (own.length === 0) continue;

    const first = row + 1;
    for (const t of own) {
      row += 1;
      writeRow(sheet, row, [
        new Date(`${t.date}T00:00:00Z`),
        activity.name,
        t.description ?? '',
        t.type === 'income' ? t.amount : null,
        t.type === 'expense' ? t.amount : null,
      ]);
    }

    // The activity name stays in the row so a filter on Activity keeps the subtotal
    row += 1;
    writeTotalRow(sheet, row, activity.name, 'Total', first, row - 1, own);
    subtotalRows.set(activity.id, row);

    // Show each date and the activity name once; the values stay in the cells for filters
    hideRepeats(sheet, 'A', first, row - 1, (rules += 1));
    hideRepeats(sheet, 'B', first, row, (rules += 1));
  }

  const lastRow = row;
  sheet.autoFilter = `A1:E${lastRow}`;

  // SUBTOTAL skips other SUBTOTALs, so the sections aren't counted twice
  writeTotalRow(sheet, lastRow + 2, null, 'Grand total', 2, lastRow, rows);

  return subtotalRows;
}

function writeTotalRow(
  sheet: ExcelJS.Worksheet,
  row: number,
  activity: string | null,
  label: string,
  first: number,
  last: number,
  rows: ExportTransaction[],
) {
  // SUBTOTAL ignores rows hidden by the filter, so totals follow it
  const total = writeRow(sheet, row, [
    null,
    activity,
    label,
    { formula: `SUBTOTAL(109,D${first}:D${last})`, result: sum(rows, 'income') },
    { formula: `SUBTOTAL(109,E${first}:E${last})`, result: sum(rows, 'expense') },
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
  months: Map<string, ExportTransaction[]>,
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

  for (const [month, rows] of months) {
    row += 1;
    let monthTotal = 0;

    sheet.getCell(row, 1).value = month;

    activities.forEach((activity, i) => {
      const own = rows.filter((t) => t.activityId === activity.id);
      const balance = sum(own, 'income') - sum(own, 'expense');
      const subtotal = subtotalRows.get(month)?.get(activity.id);

      sheet.getCell(row, firstActivityCol + i).value = subtotal
        ? { formula: `'${month}'!D${subtotal}-'${month}'!E${subtotal}`, result: balance }
        : 0;
      monthTotal += balance;
    });

    closing += monthTotal;
    sheet.getCell(row, totalCol).value = {
      formula: `SUM(${letter(firstActivityCol)}${row}:${letter(totalCol - 1)}${row})`,
      result: monthTotal,
    };
    sheet.getCell(row, closingCol).value = {
      formula:
        row === 2
          ? `${letter(totalCol)}2`
          : `${letter(closingCol)}${row - 1}+${letter(totalCol)}${row}`,
      result: closing,
    };
  }
}

function groupByMonth(transactions: ExportTransaction[]) {
  const months = new Map<string, ExportTransaction[]>();
  // Same-day income comes before expenses; otherwise the order they came in is kept
  const sorted = [...transactions].sort(
    (a, b) => a.date.localeCompare(b.date) || kindOrder(a) - kindOrder(b),
  );

  for (const t of sorted) {
    const month = t.date.slice(0, 7);
    const rows = months.get(month);
    if (rows) rows.push(t);
    else months.set(month, [t]);
  }

  return months;
}

function kindOrder(t: ExportTransaction) {
  return t.type === 'income' ? 0 : 1;
}

function sum(rows: ExportTransaction[], type: ExportTransaction['type']) {
  return rows.filter((t) => t.type === type).reduce((total, t) => total + t.amount, 0);
}

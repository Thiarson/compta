import { buildWorkbook } from '../../utils/workbook.js';

import type { buildActivitiesRepository } from '../activities/activities.repository.js';
import type { buildTransactionsRepository } from '../transactions/transactions.repository.js';
import type { ExportActivity, ExportMovement, ExportTransaction } from '../../utils/workbook.js';

type ActivitiesRepository = ReturnType<typeof buildActivitiesRepository>;
type TransactionsRepository = ReturnType<typeof buildTransactionsRepository>;

type TransactionRow = Awaited<
  ReturnType<TransactionsRepository['getAllTransactionsByUserId']>
>[number];

function withLineDescription<Row extends TransactionRow>(row: Row) {
  const { description, lineDescription } = row;
  return { ...row, description: [description, lineDescription].filter(Boolean).join(': ') };
}

function isIncomeOrExpense(row: TransactionRow): row is TransactionRow & ExportTransaction {
  return row.type === 'income' || row.type === 'expense';
}

function toMovement(row: TransactionRow): ExportMovement {
  const { type, amount, date, accountName, otherAccountName } = row;

  if (type === 'opening' || type === 'debt') {
    return {
      kind: type === 'opening' ? 'Opening balance' : 'Debt',
      moneyIn: Math.max(amount, 0),
      moneyOut: Math.max(-amount, 0),
      description: (type === 'opening' ? accountName : row.description) ?? '',
      date,
    };
  }

  // A deleted account isn't exported, so only the other side of the transfer counts
  return {
    kind: 'Transfer',
    moneyIn: row.isOtherAccountActive ? amount : 0,
    moneyOut: row.isAccountActive ? amount : 0,
    description: `${accountName} → ${otherAccountName}: ${row.description}`,
    date,
  };
}

export function buildExportService(
  activitiesRepository: ActivitiesRepository,
  transactionsRepository: TransactionsRepository,
) {
  return {
    async exportWorkbook(userId: string) {
      const [activities, rows] = await Promise.all([
        activitiesRepository.getAllByUserId(userId),
        transactionsRepository.getAllTransactionsByUserId(userId),
      ]);

      const oldestFirst = rows.toReversed();
      const transactions = oldestFirst.filter(isIncomeOrExpense).map(withLineDescription);
      const movements = oldestFirst.filter((row) => !isIncomeOrExpense(row)).map(toMovement);

      const used = new Set(transactions.map((t) => t.activityId));
      const sections: ExportActivity[] = activities.filter((a) => used.has(a.id));
      if (used.has(null)) sections.push({ id: null, name: 'No activity' });

      return buildWorkbook(sections, transactions, movements);
    },
  };
}

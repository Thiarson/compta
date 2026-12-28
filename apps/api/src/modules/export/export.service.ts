import { buildWorkbook } from '../../utils/workbook.js';

import type { buildActivitiesRepository } from '../activities/activities.repository.js';
import type { buildTransactionsRepository } from '../transactions/transactions.repository.js';
import type { ExportActivity, ExportMovement, ExportTransaction } from '../../utils/workbook.js';

type ActivitiesRepository = ReturnType<typeof buildActivitiesRepository>;
type TransactionsRepository = ReturnType<typeof buildTransactionsRepository>;

type TransactionRow = Awaited<
  ReturnType<TransactionsRepository['getAllTransactionsByUserId']>
>[number];

function isIncomeOrExpense(row: TransactionRow): row is TransactionRow & ExportTransaction {
  return row.type === 'income' || row.type === 'expense';
}

function toOpeningMovement({ amount, date, accountName }: TransactionRow): ExportMovement {
  return {
    kind: 'Opening balance',
    moneyIn: Math.max(amount, 0),
    moneyOut: Math.max(-amount, 0),
    description: accountName,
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
      const transactions = oldestFirst.filter(isIncomeOrExpense);
      const movements = oldestFirst.filter((row) => row.type === 'opening').map(toOpeningMovement);

      const used = new Set(transactions.map((t) => t.activityId));
      const sections: ExportActivity[] = activities.filter((a) => used.has(a.id));
      if (used.has(null)) sections.push({ id: null, name: 'No activity' });

      return buildWorkbook(sections, transactions, movements);
    },
  };
}

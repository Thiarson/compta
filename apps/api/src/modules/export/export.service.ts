import { buildWorkbook } from '../../utils/workbook.js';

import type { buildActivitiesRepository } from '../activities/activities.repository.js';
import type { buildTransactionsRepository } from '../transactions/transactions.repository.js';
import type { ExportActivity } from '../../utils/workbook.js';

type ActivitiesRepository = ReturnType<typeof buildActivitiesRepository>;
type TransactionsRepository = ReturnType<typeof buildTransactionsRepository>;

export function buildExportService(
  activitiesRepository: ActivitiesRepository,
  transactionsRepository: TransactionsRepository,
) {
  return {
    async exportWorkbook(userId: string) {
      const [activities, transactions] = await Promise.all([
        activitiesRepository.getAllByUserId(userId),
        transactionsRepository.getAllTransactionsByUserId(userId),
      ]);

      const used = new Set(transactions.map((t) => t.activityId));
      const sections: ExportActivity[] = activities.filter((a) => used.has(a.id));
      if (used.has(null)) sections.push({ id: null, name: 'No activity' });

      return buildWorkbook(sections, transactions.reverse());
    },
  };
}

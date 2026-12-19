import { buildWorkbook } from '../../utils/workbook.js';

import type { buildExportRepository } from './export.repository.js';

type ExportRepository = ReturnType<typeof buildExportRepository>;

export function buildExportService(exportRepository: ExportRepository) {
  return {
    async exportWorkbook(userId: string) {
      const [accounts, transactions] = await Promise.all([
        exportRepository.findAccountsByUserId(userId),
        exportRepository.findTransactionsByUserId(userId),
      ]);

      return buildWorkbook(accounts, transactions);
    },
  };
}

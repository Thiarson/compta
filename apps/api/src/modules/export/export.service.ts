import { buildWorkbook } from '../../utils/workbook.js';

import type { buildAccountsRepository } from '../accounts/accounts.repository.js';
import type { buildTransactionsRepository } from '../transactions/transactions.repository.js';

type AccountsRepository = ReturnType<typeof buildAccountsRepository>;
type TransactionsRepository = ReturnType<typeof buildTransactionsRepository>;

export function buildExportService(
  accountsRepository: AccountsRepository,
  transactionsRepository: TransactionsRepository,
) {
  return {
    async exportWorkbook(userId: string) {
      const [accounts, transactions] = await Promise.all([
        accountsRepository.getAllAccountByUserId(userId),
        transactionsRepository.getAllTransactionsByUserId(userId),
      ]);

      return buildWorkbook(accounts, transactions.reverse());
    },
  };
}

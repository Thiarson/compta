import type { buildLedgerService } from '../ledger/ledger.service.js';
import type { buildTransactionsRepository } from './transactions.repository.js';
import type { AddTransactionBody, UpdateTransactionBody } from '@compta/contracts';

type LedgerService = ReturnType<typeof buildLedgerService>;
type TransactionsRepository = ReturnType<typeof buildTransactionsRepository>;

export function buildTransactionsService(
  transactionsRepository: TransactionsRepository,
  ledgerService: LedgerService,
) {
  return {
    async getAllUserTransactions(userId: string) {
      return await transactionsRepository.getAllTransactionsByUserId(userId);
    },

    async createTransaction(userId: string, data: AddTransactionBody) {
      const { id, createdAt } = await ledgerService.createTransaction(userId, data);

      return { ...data, id, createdAt };
    },

    async updateTransaction(userId: string, transactionId: string, data: UpdateTransactionBody) {
      const { id, createdAt } = await ledgerService.updateTransaction(userId, transactionId, data);

      return { ...data, id, createdAt };
    },

    async deleteTransaction(userId: string, transactionId: string) {
      await ledgerService.deleteTransaction(userId, transactionId);
    },
  };
}

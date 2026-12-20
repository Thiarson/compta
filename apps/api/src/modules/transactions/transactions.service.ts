import { NotFoundError } from '../../utils/http-error.js';

import type { buildTransactionsRepository } from './transactions.repository.js';
import type { AddTransactionBody, UpdateTransactionBody } from '@compta/contracts';

type TransactionsRepository = ReturnType<typeof buildTransactionsRepository>;

export function buildTransactionsService(transactionsRepository: TransactionsRepository) {
  return {
    async getAllUserTransactions(userId: string) {
      return await transactionsRepository.getAllTransactionsByUserId(userId);
    },

    async createTransaction(userId: string, data: AddTransactionBody) {
      const account = await transactionsRepository.findAccountByIdAndUserId(data.accountId, userId);

      if (!account) {
        throw new NotFoundError('Account not found');
      }

      return await transactionsRepository.createTransaction(data);
    },

    async updateTransaction(userId: string, transactionId: string, data: UpdateTransactionBody) {
      const account = await transactionsRepository.findAccountByIdAndUserId(data.accountId, userId);

      if (!account) {
        throw new NotFoundError('Account not found');
      }

      const transaction = await transactionsRepository.findByIdAndAccountId(
        transactionId,
        data.accountId,
      );

      if (!transaction) {
        throw new NotFoundError('Transaction not found');
      }

      return await transactionsRepository.updateTransaction(transactionId, data);
    },

    async deleteTransaction(userId: string, transactionId: string) {
      const transaction = await transactionsRepository.findByIdAndUserId(transactionId, userId);

      if (!transaction) {
        throw new NotFoundError('Transaction not found');
      }

      await transactionsRepository.softDeleteById(transactionId);
    },
  };
}

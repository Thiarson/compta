import { NotFoundError } from '../../utils/http-error.js';

import type { buildTransactionsRepository } from './transactions.repository.js';
import type { AddTransactionBody, UpdateTransactionBody } from '@compta/contracts';

type TransactionsRepository = ReturnType<typeof buildTransactionsRepository>;

export function buildTransactionsService(transactionsRepository: TransactionsRepository) {
  async function assertCanAccessAccount(userId: string, accountId: string) {
    const account = await transactionsRepository.findAccountByIdAndUserId(accountId, userId);

    if (!account) {
      throw new NotFoundError('Account not found', 'ACCOUNT_NOT_FOUND');
    }
  }

  return {
    async getAllUserTransactions(userId: string) {
      return await transactionsRepository.getAllTransactionsByUserId(userId);
    },

    async createTransaction(userId: string, data: AddTransactionBody) {
      await assertCanAccessAccount(userId, data.accountId);

      return await transactionsRepository.createTransaction(data);
    },

    async updateTransaction(userId: string, transactionId: string, data: UpdateTransactionBody) {
      await assertCanAccessAccount(userId, data.accountId);

      const transaction = await transactionsRepository.findByIdAndAccountId(
        transactionId,
        data.accountId,
      );

      if (!transaction) {
        throw new NotFoundError('Transaction not found', 'TRANSACTION_NOT_FOUND');
      }

      return await transactionsRepository.updateTransaction(transactionId, data);
    },

    async deleteTransaction(userId: string, transactionId: string) {
      const transaction = await transactionsRepository.findByIdAndUserId(transactionId, userId);

      if (!transaction) {
        throw new NotFoundError('Transaction not found', 'TRANSACTION_NOT_FOUND');
      }

      await transactionsRepository.softDeleteById(transactionId);
    },
  };
}

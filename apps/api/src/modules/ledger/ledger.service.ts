import { NotFoundError } from '../../utils/http-error.js';

import type { Database, DbTransaction } from '@compta/db';
import type { buildLedgerRepository } from './ledger.repository.js';
import type { AddTransactionBody, UpdateTransactionBody } from '@compta/contracts';

type LedgerRepository = ReturnType<typeof buildLedgerRepository>;

export function buildLedgerService(db: Database['db'], ledgerRepository: LedgerRepository) {
  async function lockWallet(userId: string, walletId: string, tx: DbTransaction) {
    const wallet = await ledgerRepository.lockActiveWallet(walletId, userId, tx);

    if (!wallet) {
      throw new NotFoundError('Account not found', 'ACCOUNT_NOT_FOUND');
    }
  }

  async function findCategoryAccount(
    userId: string,
    entryId: string,
    { categoryId, type }: AddTransactionBody,
    tx: DbTransaction,
  ) {
    if (categoryId === null) {
      return await ledgerRepository.getBuiltInAccount(`uncategorized_${type}`, userId, tx);
    }

    const category = await ledgerRepository.findCategory(categoryId, type, userId, entryId, tx);

    if (!category) {
      throw new NotFoundError('Category not found', 'CATEGORY_NOT_FOUND');
    }

    return category;
  }

  async function checkActivity(
    userId: string,
    entryId: string,
    { activityId }: AddTransactionBody,
    tx: DbTransaction,
  ) {
    if (activityId === null) return;

    const activity = await ledgerRepository.findActivity(activityId, userId, entryId, tx);

    if (!activity) {
      throw new NotFoundError('Activity not found', 'ACTIVITY_NOT_FOUND');
    }
  }

  async function createLines(
    userId: string,
    entryId: string,
    categoryAccountId: string,
    { accountId, activityId, type, amount }: AddTransactionBody,
    tx: DbTransaction,
  ) {
    const walletAmount = type === 'income' ? amount : -amount;

    await ledgerRepository.createLines(
      [
        { userId, entryId, accountId, amount: walletAmount },
        { userId, entryId, accountId: categoryAccountId, activityId, amount: -walletAmount },
      ],
      tx,
    );
  }

  return {
    async createTransaction(userId: string, data: AddTransactionBody) {
      const { date, description } = data;

      return await db.transaction(async (tx) => {
        await lockWallet(userId, data.accountId, tx);

        const entry = await ledgerRepository.createEntry({ userId, date, description }, tx);
        const category = await findCategoryAccount(userId, entry.id, data, tx);
        await checkActivity(userId, entry.id, data, tx);
        await createLines(userId, entry.id, category.id, data, tx);

        return entry;
      });
    },

    async updateTransaction(userId: string, transactionId: string, data: UpdateTransactionBody) {
      const { accountId, date, description } = data;

      return await db.transaction(async (tx) => {
        await lockWallet(userId, accountId, tx);

        // Before its lines: this locks the entry, so concurrent edits wait for each other
        const entry = await ledgerRepository.updateWalletEntry(
          transactionId,
          userId,
          accountId,
          { date, description },
          tx,
        );
        if (!entry) {
          throw new NotFoundError('Transaction not found', 'TRANSACTION_NOT_FOUND');
        }

        // Before its lines go: the entry may keep an archived category or activity it already has
        const category = await findCategoryAccount(userId, entry.id, data, tx);
        await checkActivity(userId, entry.id, data, tx);
        await ledgerRepository.deleteLines(entry.id, tx);
        await createLines(userId, entry.id, category.id, data, tx);

        return entry;
      });
    },

    async deleteTransaction(userId: string, transactionId: string) {
      const deleted = await ledgerRepository.softDeleteEntry(transactionId, userId);

      if (!deleted) {
        throw new NotFoundError('Transaction not found', 'TRANSACTION_NOT_FOUND');
      }
    },
  };
}

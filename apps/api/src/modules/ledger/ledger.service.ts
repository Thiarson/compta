import { NotFoundError } from '../../utils/http-error.js';

import type { Database, DbTransaction } from '@compta/db';
import type { buildLedgerRepository } from './ledger.repository.js';
import type { AddTransactionBody, OpeningBalance, UpdateTransactionBody } from '@compta/contracts';

type LedgerRepository = ReturnType<typeof buildLedgerRepository>;
type Labels = Pick<AddTransactionBody, 'type' | 'categoryId' | 'activityId'>;

export function buildLedgerService(db: Database['db'], ledgerRepository: LedgerRepository) {
  async function lockWallet(userId: string, walletId: string, tx: DbTransaction) {
    const wallet = await ledgerRepository.lockActiveWallet(walletId, userId, tx);

    if (!wallet) {
      throw new NotFoundError('Account not found', 'ACCOUNT_NOT_FOUND');
    }
  }

  async function findCategoryAccount(
    userId: string,
    usedById: string | null,
    { categoryId, type }: Labels,
    tx: DbTransaction,
  ) {
    if (categoryId === null) {
      return await ledgerRepository.getBuiltInAccount(`uncategorized_${type}`, userId, tx);
    }

    const category = await ledgerRepository.findCategory(categoryId, type, userId, usedById, tx);

    if (!category) {
      throw new NotFoundError('Category not found', 'CATEGORY_NOT_FOUND');
    }

    return category;
  }

  async function checkActivity(
    userId: string,
    usedById: string | null,
    { activityId }: Labels,
    tx: DbTransaction,
  ) {
    if (activityId === null) return;

    const activity = await ledgerRepository.findActivity(activityId, userId, usedById, tx);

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

  async function createEntry(
    userId: string,
    data: AddTransactionBody,
    scheduledPaymentId: string | null,
    tx: DbTransaction,
  ) {
    const { accountId, date, description } = data;
    await lockWallet(userId, accountId, tx);

    const category = await findCategoryAccount(userId, scheduledPaymentId, data, tx);
    await checkActivity(userId, scheduledPaymentId, data, tx);

    const entry = await ledgerRepository.createEntry({ userId, date, description }, tx);
    await createLines(userId, entry.id, category.id, data, tx);

    return entry;
  }

  return {
    async createTransaction(userId: string, data: AddTransactionBody) {
      return await db.transaction((tx) => createEntry(userId, data, null, tx));
    },

    /** Part of the caller's transaction, so that the payment and its entry are saved together. */
    async createScheduledExpense(
      userId: string,
      scheduledPaymentId: string,
      data: Omit<AddTransactionBody, 'type'>,
      tx: DbTransaction,
    ) {
      return await createEntry(userId, { ...data, type: 'expense' }, scheduledPaymentId, tx);
    },

    async checkLabels(
      userId: string,
      labels: Labels,
      scheduledPaymentId: string | null,
      tx: DbTransaction,
    ) {
      await findCategoryAccount(userId, scheduledPaymentId, labels, tx);
      await checkActivity(userId, scheduledPaymentId, labels, tx);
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

    /** The caller must have locked the wallet, so that it never gets two opening balances. */
    async setOpeningBalance(
      userId: string,
      walletId: string,
      openingBalance: OpeningBalance,
      tx: DbTransaction,
    ) {
      if (openingBalance === null) {
        await ledgerRepository.softDeleteOpeningEntry(walletId, userId, tx);
        return;
      }

      const { amount, date } = openingBalance;
      const existing = await ledgerRepository.updateOpeningEntry(walletId, userId, date, tx);
      if (existing) await ledgerRepository.deleteLines(existing.id, tx);

      const entry = existing ?? (await ledgerRepository.createEntry({ userId, date }, tx));
      const opening = await ledgerRepository.getBuiltInAccount('opening_balance', userId, tx);
      await ledgerRepository.createLines(
        [
          { userId, entryId: entry.id, accountId: walletId, amount },
          { userId, entryId: entry.id, accountId: opening.id, amount: -amount },
        ],
        tx,
      );
    },

    async deleteTransaction(userId: string, transactionId: string) {
      const deleted = await ledgerRepository.softDeleteEntry(transactionId, userId);

      if (!deleted) {
        throw new NotFoundError('Transaction not found', 'TRANSACTION_NOT_FOUND');
      }
    },
  };
}

import { BadRequestError, NotFoundError } from '../../utils/http-error.js';

import type { Database, DbTransaction } from '@compta/db';
import type { DebtRow } from '../debts/debts.repository.js';
import type { buildLedgerRepository } from './ledger.repository.js';
import type {
  AddTransactionBody,
  AddTransferBody,
  CreateLoanBody,
  CreatePaidForMeBody,
  OpeningBalance,
  RepayDebtBody,
  TransactionLine,
  UpdateDebtBody,
  UpdateTransactionBody,
  UpdateTransferBody,
} from '@compta/contracts';

type LedgerRepository = ReturnType<typeof buildLedgerRepository>;
type Labels = Pick<AddTransactionBody, 'type' | 'activityId'> & Pick<TransactionLine, 'categoryId'>;

export function buildLedgerService(db: Database['db'], ledgerRepository: LedgerRepository) {
  async function lockWallets(userId: string, walletIds: string[], tx: DbTransaction) {
    const wallets = await ledgerRepository.lockActiveWallets(walletIds, userId, tx);

    if (wallets.length !== walletIds.length) {
      throw new NotFoundError('Account not found', 'ACCOUNT_NOT_FOUND');
    }
  }

  async function findCategoryAccount(
    userId: string,
    usedById: string | null,
    { categoryId, type }: Omit<Labels, 'activityId'>,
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

  async function findLineAccounts(
    userId: string,
    usedById: string | null,
    { type, lines }: Pick<AddTransactionBody, 'type' | 'lines'>,
    tx: DbTransaction,
  ) {
    const ids: string[] = [];
    for (const { categoryId } of lines) {
      ids.push((await findCategoryAccount(userId, usedById, { categoryId, type }, tx)).id);
    }
    return ids;
  }

  async function checkActivity(
    userId: string,
    usedById: string | null,
    { activityId }: Pick<Labels, 'activityId'>,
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
    categoryAccountIds: string[],
    { accountId, activityId, type, lines }: AddTransactionBody,
    tx: DbTransaction,
  ) {
    const sign = type === 'income' ? 1 : -1;
    const total = lines.reduce((sum, { amount }) => sum + amount, 0);

    await ledgerRepository.createLines(
      [
        { userId, entryId, accountId, amount: sign * total },
        ...lines.map(({ amount, description }, position) => ({
          userId,
          entryId,
          accountId: categoryAccountIds[position],
          activityId,
          amount: -sign * amount,
          description,
          position,
        })),
      ],
      tx,
    );
  }

  async function createTransferLines(
    userId: string,
    entryId: string,
    feeAccountIds: string[],
    { accountId, toAccountId, amount, lines }: AddTransferBody,
    tx: DbTransaction,
  ) {
    const fees = lines.reduce((sum, line) => sum + line.amount, 0);

    await ledgerRepository.createLines(
      [
        { userId, entryId, accountId, amount: -amount - fees },
        { userId, entryId, accountId: toAccountId, amount },
        ...lines.map((line, index) => ({
          userId,
          entryId,
          accountId: feeAccountIds[index],
          amount: line.amount,
          description: line.description,
          position: index + 1,
        })),
      ],
      tx,
    );
  }

  async function lockTransferWallets(
    userId: string,
    { accountId, toAccountId }: AddTransferBody,
    tx: DbTransaction,
  ) {
    if (accountId === toAccountId) {
      throw new BadRequestError('Cannot transfer to the same account', 'SAME_ACCOUNT');
    }

    await lockWallets(userId, [accountId, toAccountId], tx);
  }

  async function createEntry(
    userId: string,
    data: AddTransactionBody,
    scheduledPaymentId: string | null,
    tx: DbTransaction,
  ) {
    const { accountId, date, description } = data;
    await lockWallets(userId, [accountId], tx);

    const categoryIds = await findLineAccounts(userId, scheduledPaymentId, data, tx);
    await checkActivity(userId, scheduledPaymentId, data, tx);

    const entry = await ledgerRepository.createEntry({ userId, date, description }, tx);
    await createLines(userId, entry.id, categoryIds, data, tx);

    return entry;
  }

  return {
    async createTransaction(userId: string, data: AddTransactionBody) {
      return await db.transaction((tx) => createEntry(userId, data, null, tx));
    },

    /** Part of the caller's transaction, so that what is paid and its entry are saved together. */
    async createExpense(
      userId: string,
      scheduledPaymentId: string | null,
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
        await lockWallets(userId, [accountId], tx);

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

        // Before its lines go: the entry may keep the archived categories or activity it already has
        const categoryIds = await findLineAccounts(userId, entry.id, data, tx);
        await checkActivity(userId, entry.id, data, tx);
        await ledgerRepository.deleteLines(entry.id, tx);
        await createLines(userId, entry.id, categoryIds, data, tx);

        return entry;
      });
    },

    async createTransfer(userId: string, data: AddTransferBody) {
      const { date, description } = data;

      return await db.transaction(async (tx) => {
        await lockTransferWallets(userId, data, tx);
        const feeIds = await findLineAccounts(userId, null, { ...data, type: 'expense' }, tx);

        const entry = await ledgerRepository.createEntry({ userId, date, description }, tx);
        await createTransferLines(userId, entry.id, feeIds, data, tx);

        return entry;
      });
    },

    async updateTransfer(userId: string, transferId: string, data: UpdateTransferBody) {
      const { date, description } = data;

      return await db.transaction(async (tx) => {
        await lockTransferWallets(userId, data, tx);

        const entry = await ledgerRepository.updateTransferEntry(
          transferId,
          userId,
          { date, description },
          tx,
        );
        if (!entry) {
          throw new NotFoundError('Transaction not found', 'TRANSACTION_NOT_FOUND');
        }

        const feeIds = await findLineAccounts(userId, entry.id, { ...data, type: 'expense' }, tx);
        await ledgerRepository.deleteLines(entry.id, tx);
        await createTransferLines(userId, entry.id, feeIds, data, tx);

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

    async createLoan(
      userId: string,
      debtId: string,
      { kind, accountId, activityId, amount, date }: CreateLoanBody,
      tx: DbTransaction,
    ) {
      if (accountId !== null) await lockWallets(userId, [accountId], tx);
      const sourceId =
        accountId ?? (await ledgerRepository.getBuiltInAccount('opening_balance', userId, tx)).id;
      await checkActivity(userId, null, { activityId }, tx);

      const entryId = (await ledgerRepository.createEntry({ userId, date }, tx)).id;
      const debtAmount = kind === 'lent' ? amount : -amount;
      await ledgerRepository.createLines(
        [
          { userId, entryId, accountId: sourceId, amount: -debtAmount },
          { userId, entryId, accountId: debtId, activityId, amount: debtAmount },
        ],
        tx,
      );
    },

    /** No wallet changes: the expense counts now, and its repayments won't. */
    async createExpensePaidForMe(
      userId: string,
      debtId: string,
      { categoryId, activityId, amount, date }: CreatePaidForMeBody,
      tx: DbTransaction,
    ) {
      const labels = { type: 'expense', categoryId, activityId } as const;
      const category = await findCategoryAccount(userId, null, labels, tx);
      await checkActivity(userId, null, labels, tx);

      const entryId = (await ledgerRepository.createEntry({ userId, date }, tx)).id;
      await ledgerRepository.createLines(
        [
          { userId, entryId, accountId: category.id, activityId, amount },
          { userId, entryId, accountId: debtId, activityId, amount: -amount },
        ],
        tx,
      );
    },

    /** The caller must have locked the debt. */
    async changeDebtEntry(
      userId: string,
      debt: DebtRow,
      { amount, date }: Pick<UpdateDebtBody, 'amount' | 'date'>,
      tx: DbTransaction,
    ) {
      if (debt.accountId !== null) await lockWallets(userId, [debt.accountId], tx);

      await ledgerRepository.resizeEntry(debt.entryId, amount, tx);
      await ledgerRepository.moveEntry(debt.entryId, date, tx);
    },

    /** The caller must have locked the debt, so that it is never repaid beyond what is left. */
    async createRepayment(
      userId: string,
      debt: DebtRow,
      { accountId, categoryId, activityId, amount, interest, date }: RepayDebtBody,
      tx: DbTransaction,
    ) {
      await lockWallets(userId, [accountId], tx);
      await checkActivity(userId, debt.entryId, { activityId }, tx);

      const entryId = (await ledgerRepository.createEntry({ userId, date }, tx)).id;
      const sign = debt.kind === 'lent' ? -1 : 1;
      const lines = [
        { userId, entryId, accountId, amount: -sign * amount },
        { userId, entryId, accountId: debt.id, activityId, amount: sign * (amount - interest) },
      ];

      if (interest > 0) {
        const type = debt.kind === 'lent' ? 'income' : 'expense';
        const labels = { type, categoryId, activityId } as const;
        const category = await findCategoryAccount(userId, null, labels, tx);
        lines.push({
          userId,
          entryId,
          accountId: category.id,
          activityId,
          amount: sign * interest,
        });
      }

      await ledgerRepository.createLines(lines, tx);
    },

    async deleteRepayment(userId: string, debtId: string, repaymentId: string) {
      const deleted = await ledgerRepository.softDeleteRepayment(repaymentId, debtId, userId);

      if (!deleted) {
        throw new NotFoundError('Transaction not found', 'TRANSACTION_NOT_FOUND');
      }
    },

    async deleteDebtEntries(userId: string, debtId: string, tx: DbTransaction) {
      await ledgerRepository.softDeleteDebtEntries(debtId, userId, tx);
    },

    async deleteTransaction(userId: string, transactionId: string) {
      const deleted = await ledgerRepository.softDeleteEntry(transactionId, userId);

      if (!deleted) {
        throw new NotFoundError('Transaction not found', 'TRANSACTION_NOT_FOUND');
      }
    },
  };
}

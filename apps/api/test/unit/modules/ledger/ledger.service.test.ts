import { beforeEach, describe, expect, it, vi } from 'vitest';
import { buildLedgerService } from '../../../../src/modules/ledger/ledger.service.js';
import { NotFoundError } from '../../../../src/utils/http-error.js';

import type { AddTransactionBody } from '@compta/contracts';
import type { buildLedgerRepository } from '../../../../src/modules/ledger/ledger.repository.js';

type Db = Parameters<typeof buildLedgerService>[0];
type LedgerRepository = ReturnType<typeof buildLedgerRepository>;

const USER_ID = 'user-1';
const WALLET_ID = 'wallet-1';
const UNCATEGORIZED_ID = 'uncategorized-1';
const CATEGORY_ID = 'category-1';
const ACTIVITY_ID = 'activity-1';
const ENTRY_ID = 'entry-1';

const transaction: AddTransactionBody = {
  accountId: WALLET_ID,
  categoryId: null,
  activityId: null,
  type: 'expense',
  amount: 1000,
  description: 'Groceries',
  date: '2026-01-15',
};
const details = { date: transaction.date, description: transaction.description };

const lines = (
  walletAmount: number,
  categoryAccountId = UNCATEGORIZED_ID,
  activityId: string | null = null,
) => [
  { userId: USER_ID, entryId: ENTRY_ID, accountId: WALLET_ID, amount: walletAmount },
  {
    userId: USER_ID,
    entryId: ENTRY_ID,
    accountId: categoryAccountId,
    activityId,
    amount: -walletAmount,
  },
];

describe('ledger.service', () => {
  const tx = Symbol('transaction');
  const db = { transaction: vi.fn() };
  const repository = {
    lockActiveWallet: vi.fn(),
    getBuiltInAccount: vi.fn(),
    findCategory: vi.fn(),
    findActivity: vi.fn(),
    createEntry: vi.fn(),
    createLines: vi.fn(),
    deleteLines: vi.fn(),
    updateWalletEntry: vi.fn(),
    softDeleteEntry: vi.fn(),
  };
  const service = buildLedgerService(
    db as unknown as Db,
    repository as unknown as LedgerRepository,
  );
  const entry = { id: ENTRY_ID };

  beforeEach(() => {
    vi.resetAllMocks();
    db.transaction.mockImplementation((callback: (tx: unknown) => unknown) => callback(tx));
    repository.lockActiveWallet.mockResolvedValue({ id: WALLET_ID });
    repository.getBuiltInAccount.mockResolvedValue({ id: UNCATEGORIZED_ID });
  });

  describe('createTransaction', () => {
    it.each([
      { type: 'income', key: 'uncategorized_income', walletAmount: 1000 },
      { type: 'expense', key: 'uncategorized_expense', walletAmount: -1000 },
    ] as const)(
      'saves an uncategorized $type as two opposite lines',
      async ({ type, key, walletAmount }) => {
        repository.createEntry.mockResolvedValue(entry);

        await expect(service.createTransaction(USER_ID, { ...transaction, type })).resolves.toBe(
          entry,
        );

        expect(repository.lockActiveWallet).toHaveBeenCalledWith(WALLET_ID, USER_ID, tx);
        expect(repository.createEntry).toHaveBeenCalledWith({ userId: USER_ID, ...details }, tx);
        expect(repository.getBuiltInAccount).toHaveBeenCalledWith(key, USER_ID, tx);
        expect(repository.createLines).toHaveBeenCalledExactlyOnceWith(lines(walletAmount), tx);
      },
    );

    it('uses the chosen category', async () => {
      repository.createEntry.mockResolvedValue(entry);
      repository.findCategory.mockResolvedValue({ id: CATEGORY_ID });

      await service.createTransaction(USER_ID, { ...transaction, categoryId: CATEGORY_ID });

      expect(repository.findCategory).toHaveBeenCalledWith(
        CATEGORY_ID,
        'expense',
        USER_ID,
        ENTRY_ID,
        tx,
      );
      expect(repository.createLines).toHaveBeenCalledExactlyOnceWith(lines(-1000, CATEGORY_ID), tx);
    });

    it('throws NotFoundError when the category cannot be used', async () => {
      repository.createEntry.mockResolvedValue(entry);
      repository.findCategory.mockResolvedValue(undefined);

      await expect(
        service.createTransaction(USER_ID, { ...transaction, categoryId: CATEGORY_ID }),
      ).rejects.toThrow(new NotFoundError('Category not found', 'CATEGORY_NOT_FOUND'));
      expect(repository.createLines).not.toHaveBeenCalled();
    });

    it('sets the chosen activity on the category line only', async () => {
      repository.createEntry.mockResolvedValue(entry);
      repository.findActivity.mockResolvedValue({ id: ACTIVITY_ID });

      await service.createTransaction(USER_ID, { ...transaction, activityId: ACTIVITY_ID });

      expect(repository.findActivity).toHaveBeenCalledWith(ACTIVITY_ID, USER_ID, ENTRY_ID, tx);
      expect(repository.createLines).toHaveBeenCalledExactlyOnceWith(
        lines(-1000, UNCATEGORIZED_ID, ACTIVITY_ID),
        tx,
      );
    });

    it('throws NotFoundError when the activity cannot be used', async () => {
      repository.createEntry.mockResolvedValue(entry);
      repository.findActivity.mockResolvedValue(undefined);

      await expect(
        service.createTransaction(USER_ID, { ...transaction, activityId: ACTIVITY_ID }),
      ).rejects.toThrow(new NotFoundError('Activity not found', 'ACTIVITY_NOT_FOUND'));
      expect(repository.createLines).not.toHaveBeenCalled();
    });

    it('throws NotFoundError and saves nothing when the wallet is not found for this user', async () => {
      repository.lockActiveWallet.mockResolvedValue(undefined);

      await expect(service.createTransaction(USER_ID, transaction)).rejects.toThrow(
        new NotFoundError('Account not found', 'ACCOUNT_NOT_FOUND'),
      );
      expect(repository.createEntry).not.toHaveBeenCalled();
    });
  });

  describe('updateTransaction', () => {
    const update = () => service.updateTransaction(USER_ID, ENTRY_ID, transaction);

    it('updates the entry and replaces its lines', async () => {
      repository.updateWalletEntry.mockResolvedValue(entry);

      await expect(update()).resolves.toBe(entry);

      expect(repository.updateWalletEntry).toHaveBeenCalledWith(
        ENTRY_ID,
        USER_ID,
        WALLET_ID,
        details,
        tx,
      );
      expect(repository.deleteLines).toHaveBeenCalledExactlyOnceWith(ENTRY_ID, tx);
      expect(repository.createLines).toHaveBeenCalledExactlyOnceWith(lines(-1000), tx);
    });

    it('throws NotFoundError and updates nothing when the wallet is not found for this user', async () => {
      repository.lockActiveWallet.mockResolvedValue(undefined);

      await expect(update()).rejects.toThrow(
        new NotFoundError('Account not found', 'ACCOUNT_NOT_FOUND'),
      );
      expect(repository.updateWalletEntry).not.toHaveBeenCalled();
    });

    it('throws NotFoundError and keeps the lines when the entry is not in that wallet', async () => {
      repository.updateWalletEntry.mockResolvedValue(undefined);

      await expect(update()).rejects.toThrow(
        new NotFoundError('Transaction not found', 'TRANSACTION_NOT_FOUND'),
      );
      expect(repository.deleteLines).not.toHaveBeenCalled();
    });
  });

  describe('deleteTransaction', () => {
    it('soft-deletes the entry of this user', async () => {
      repository.softDeleteEntry.mockResolvedValue(true);

      await expect(service.deleteTransaction(USER_ID, ENTRY_ID)).resolves.toBeUndefined();
      expect(repository.softDeleteEntry).toHaveBeenCalledWith(ENTRY_ID, USER_ID);
    });

    it('throws NotFoundError when the entry is not found', async () => {
      repository.softDeleteEntry.mockResolvedValue(false);

      await expect(service.deleteTransaction(USER_ID, ENTRY_ID)).rejects.toThrow(
        new NotFoundError('Transaction not found', 'TRANSACTION_NOT_FOUND'),
      );
    });
  });
});

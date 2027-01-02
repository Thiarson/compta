import { beforeEach, describe, expect, it, vi } from 'vitest';
import { buildLedgerService } from '../../../../src/modules/ledger/ledger.service.js';
import { BadRequestError, NotFoundError } from '../../../../src/utils/http-error.js';

import type { AddTransactionBody, AddTransferBody } from '@compta/contracts';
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
  activityId: null,
  type: 'expense',
  lines: [{ categoryId: null, amount: 1000, description: null }],
  description: 'Groceries',
  date: '2026-01-15',
};
const inCategory = {
  ...transaction,
  lines: [{ ...transaction.lines[0], categoryId: CATEGORY_ID }],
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
    description: null,
    position: 0,
  },
];

describe('ledger.service', () => {
  const tx = Symbol('transaction');
  const db = { transaction: vi.fn() };
  const repository = {
    lockActiveWallets: vi.fn(),
    getBuiltInAccount: vi.fn(),
    findCategory: vi.fn(),
    findActivity: vi.fn(),
    createEntry: vi.fn(),
    createLines: vi.fn(),
    deleteLines: vi.fn(),
    updateWalletEntry: vi.fn(),
    updateTransferEntry: vi.fn(),
    updateOpeningEntry: vi.fn(),
    softDeleteOpeningEntry: vi.fn(),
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
    repository.lockActiveWallets.mockResolvedValue([{ id: WALLET_ID }]);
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

        expect(repository.lockActiveWallets).toHaveBeenCalledWith([WALLET_ID], USER_ID, tx);
        expect(repository.createEntry).toHaveBeenCalledWith({ userId: USER_ID, ...details }, tx);
        expect(repository.getBuiltInAccount).toHaveBeenCalledWith(key, USER_ID, tx);
        expect(repository.createLines).toHaveBeenCalledExactlyOnceWith(lines(walletAmount), tx);
      },
    );

    it('uses the chosen category', async () => {
      repository.createEntry.mockResolvedValue(entry);
      repository.findCategory.mockResolvedValue({ id: CATEGORY_ID });

      await service.createTransaction(USER_ID, inCategory);

      expect(repository.findCategory).toHaveBeenCalledWith(
        CATEGORY_ID,
        'expense',
        USER_ID,
        null,
        tx,
      );
      expect(repository.createLines).toHaveBeenCalledExactlyOnceWith(lines(-1000, CATEGORY_ID), tx);
    });

    it('saves one line per amount, and their total on the wallet', async () => {
      repository.createEntry.mockResolvedValue(entry);
      repository.findCategory.mockResolvedValue({ id: CATEGORY_ID });
      const fees = { categoryId: CATEGORY_ID, amount: 200, description: 'Fees' };

      await service.createTransaction(USER_ID, {
        ...transaction,
        lines: [...transaction.lines, fees],
      });

      const [wallet, main] = lines(-1000);
      expect(repository.createLines).toHaveBeenCalledExactlyOnceWith(
        [
          { ...wallet, amount: -1200 },
          main,
          { ...main, accountId: CATEGORY_ID, amount: 200, description: 'Fees', position: 1 },
        ],
        tx,
      );
    });

    it('throws NotFoundError when the category cannot be used', async () => {
      repository.createEntry.mockResolvedValue(entry);
      repository.findCategory.mockResolvedValue(undefined);

      await expect(service.createTransaction(USER_ID, inCategory)).rejects.toThrow(
        new NotFoundError('Category not found', 'CATEGORY_NOT_FOUND'),
      );
      expect(repository.createLines).not.toHaveBeenCalled();
    });

    it('sets the chosen activity on the category line only', async () => {
      repository.createEntry.mockResolvedValue(entry);
      repository.findActivity.mockResolvedValue({ id: ACTIVITY_ID });

      await service.createTransaction(USER_ID, { ...transaction, activityId: ACTIVITY_ID });

      expect(repository.findActivity).toHaveBeenCalledWith(ACTIVITY_ID, USER_ID, null, tx);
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
      repository.lockActiveWallets.mockResolvedValue([]);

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
      repository.lockActiveWallets.mockResolvedValue([]);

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

  describe('transfers', () => {
    const transfer: AddTransferBody = {
      accountId: WALLET_ID,
      toAccountId: 'wallet-2',
      amount: 1000,
      lines: [],
      ...details,
    };
    const transferLines = [
      { userId: USER_ID, entryId: ENTRY_ID, accountId: WALLET_ID, amount: -1000 },
      { userId: USER_ID, entryId: ENTRY_ID, accountId: 'wallet-2', amount: 1000 },
    ];

    beforeEach(() => {
      repository.lockActiveWallets.mockResolvedValue([{ id: WALLET_ID }, { id: 'wallet-2' }]);
    });

    it('moves the amount from one wallet to the other', async () => {
      repository.createEntry.mockResolvedValue(entry);

      await expect(service.createTransfer(USER_ID, transfer)).resolves.toBe(entry);

      expect(repository.lockActiveWallets).toHaveBeenCalledWith(
        [WALLET_ID, 'wallet-2'],
        USER_ID,
        tx,
      );
      expect(repository.createLines).toHaveBeenCalledExactlyOnceWith(transferLines, tx);
    });

    it('replaces the lines of an edited transfer', async () => {
      repository.updateTransferEntry.mockResolvedValue(entry);

      await expect(service.updateTransfer(USER_ID, ENTRY_ID, transfer)).resolves.toBe(entry);

      expect(repository.updateTransferEntry).toHaveBeenCalledWith(ENTRY_ID, USER_ID, details, tx);
      expect(repository.deleteLines).toHaveBeenCalledExactlyOnceWith(ENTRY_ID, tx);
      expect(repository.createLines).toHaveBeenCalledExactlyOnceWith(transferLines, tx);
    });

    it('throws NotFoundError when one of the wallets is not found for this user', async () => {
      repository.lockActiveWallets.mockResolvedValue([{ id: WALLET_ID }]);

      await expect(service.createTransfer(USER_ID, transfer)).rejects.toThrow(
        new NotFoundError('Account not found', 'ACCOUNT_NOT_FOUND'),
      );
      expect(repository.createEntry).not.toHaveBeenCalled();
    });

    it('refuses a transfer to the same wallet', async () => {
      await expect(
        service.createTransfer(USER_ID, { ...transfer, toAccountId: WALLET_ID }),
      ).rejects.toThrow(new BadRequestError('Cannot transfer to the same account', 'SAME_ACCOUNT'));
      expect(repository.createEntry).not.toHaveBeenCalled();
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

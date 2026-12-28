import { beforeEach, describe, expect, it, vi } from 'vitest';
import { buildAccountsService } from '../../../../src/modules/accounts/accounts.service.js';
import { ConflictError, NotFoundError } from '../../../../src/utils/http-error.js';

import type { buildAccountsRepository } from '../../../../src/modules/accounts/accounts.repository.js';

type Db = Parameters<typeof buildAccountsService>[0];
type LedgerService = Parameters<typeof buildAccountsService>[2];
type AccountsRepository = ReturnType<typeof buildAccountsRepository>;

const USER_ID = 'user-1';
const ACCOUNT_ID = 'account-1';

describe('accounts.service', () => {
  const tx = Symbol('transaction');
  const db = { transaction: vi.fn() };
  const repository = {
    getAllAccountByUserId: vi.fn(),
    createNewAccountByUserId: vi.fn(),
    rename: vi.fn(),
    lockActiveWallets: vi.fn(),
    softDelete: vi.fn(),
  };
  const ledgerService = { setOpeningBalance: vi.fn() };
  const service = buildAccountsService(
    db as unknown as Db,
    repository as unknown as AccountsRepository,
    ledgerService as unknown as LedgerService,
  );

  beforeEach(() => {
    vi.resetAllMocks();
    db.transaction.mockImplementation((callback: (tx: unknown) => unknown) => callback(tx));
  });

  describe('deleteAccount', () => {
    it('deletes the account of this user while its wallets are locked', async () => {
      repository.lockActiveWallets.mockResolvedValue([{ id: ACCOUNT_ID }, { id: 'account-2' }]);

      await expect(service.deleteAccount(USER_ID, ACCOUNT_ID)).resolves.toBeUndefined();

      expect(repository.lockActiveWallets).toHaveBeenCalledWith(USER_ID, tx);
      expect(repository.softDelete).toHaveBeenCalledExactlyOnceWith(
        ACCOUNT_ID,
        expect.any(Date),
        tx,
      );
    });

    it('throws NotFoundError when the account is not found for this user', async () => {
      repository.lockActiveWallets.mockResolvedValue([{ id: 'account-2' }]);

      await expect(service.deleteAccount(USER_ID, ACCOUNT_ID)).rejects.toThrow(
        new NotFoundError('Account not found', 'ACCOUNT_NOT_FOUND'),
      );
      expect(repository.softDelete).not.toHaveBeenCalled();
    });

    it('throws ConflictError when it is the only active account', async () => {
      repository.lockActiveWallets.mockResolvedValue([{ id: ACCOUNT_ID }]);

      await expect(service.deleteAccount(USER_ID, ACCOUNT_ID)).rejects.toThrow(
        new ConflictError('Cannot delete your only account', 'LAST_ACCOUNT'),
      );
      expect(repository.softDelete).not.toHaveBeenCalled();
    });
  });

  describe('getAllUserAccounts', () => {
    it("returns the repository's accounts for the user", async () => {
      const accounts = [{ id: ACCOUNT_ID, name: 'Personal' }];
      repository.getAllAccountByUserId.mockResolvedValue(accounts);

      await expect(service.getAllUserAccounts(USER_ID)).resolves.toBe(accounts);
      expect(repository.getAllAccountByUserId).toHaveBeenCalledWith(USER_ID);
    });
  });

  describe('updateAccount', () => {
    const changes = { name: 'Bank', openingBalance: { amount: 5000, date: '2026-01-01' } };

    it('renames the account, then sets its opening balance', async () => {
      repository.rename.mockResolvedValue({ id: ACCOUNT_ID, name: 'Bank' });

      await expect(service.updateAccount(USER_ID, ACCOUNT_ID, changes)).resolves.toEqual({
        id: ACCOUNT_ID,
        ...changes,
      });
      expect(repository.rename).toHaveBeenCalledWith(ACCOUNT_ID, USER_ID, 'Bank', tx);
      expect(ledgerService.setOpeningBalance).toHaveBeenCalledExactlyOnceWith(
        USER_ID,
        ACCOUNT_ID,
        changes.openingBalance,
        tx,
      );
    });

    it('throws NotFoundError when the account is not found for this user', async () => {
      repository.rename.mockResolvedValue(undefined);

      await expect(service.updateAccount(USER_ID, ACCOUNT_ID, changes)).rejects.toThrow(
        new NotFoundError('Account not found', 'ACCOUNT_NOT_FOUND'),
      );
      expect(ledgerService.setOpeningBalance).not.toHaveBeenCalled();
    });
  });

  describe('createNewAccount', () => {
    it('creates the account with its opening balance', async () => {
      const account = { name: 'Savings', openingBalance: null };
      repository.createNewAccountByUserId.mockResolvedValue({ id: ACCOUNT_ID, name: 'Savings' });

      await expect(service.createNewAccount(USER_ID, account)).resolves.toEqual({
        id: ACCOUNT_ID,
        ...account,
      });
      expect(repository.createNewAccountByUserId).toHaveBeenCalledWith(USER_ID, 'Savings', tx);
      expect(ledgerService.setOpeningBalance).toHaveBeenCalledExactlyOnceWith(
        USER_ID,
        ACCOUNT_ID,
        null,
        tx,
      );
    });
  });
});

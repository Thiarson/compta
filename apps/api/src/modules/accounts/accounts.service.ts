import { NotFoundError, ConflictError } from '../../utils/http-error.js';

import type { Database } from '@compta/db';
import type { buildAccountsRepository } from './accounts.repository.js';

type AccountsRepository = ReturnType<typeof buildAccountsRepository>;

export function buildAccountsService(db: Database['db'], accountsRepository: AccountsRepository) {
  return {
    async getAllUserAccounts(userId: string) {
      return await accountsRepository.getAllAccountByUserId(userId);
    },

    async createNewAccount(userId: string, name: string) {
      return await accountsRepository.createNewAccountByUserId(userId, name);
    },

    async renameAccount(userId: string, accountId: string, name: string) {
      const account = await accountsRepository.rename(accountId, userId, name);

      if (!account) {
        throw new NotFoundError('Account not found', 'ACCOUNT_NOT_FOUND');
      }

      return account;
    },

    async deleteAccount(userId: string, accountId: string) {
      await db.transaction(async (tx) => {
        const wallets = await accountsRepository.lockActiveWallets(userId, tx);

        if (!wallets.some((wallet) => wallet.id === accountId)) {
          throw new NotFoundError('Account not found', 'ACCOUNT_NOT_FOUND');
        }

        if (wallets.length === 1) {
          throw new ConflictError('Cannot delete your only account', 'LAST_ACCOUNT');
        }

        await accountsRepository.softDelete(accountId, new Date(), tx);
      });
    },
  };
}

import { NotFoundError, ConflictError } from '../../utils/http-error.js';

import type { Database } from '@compta/db';
import type { CreateAccountBody, UpdateAccountBody } from '@compta/contracts';
import type { buildLedgerService } from '../ledger/ledger.service.js';
import type { buildAccountsRepository } from './accounts.repository.js';

type LedgerService = ReturnType<typeof buildLedgerService>;
type AccountsRepository = ReturnType<typeof buildAccountsRepository>;

export function buildAccountsService(
  db: Database['db'],
  accountsRepository: AccountsRepository,
  ledgerService: LedgerService,
) {
  return {
    async getAllUserAccounts(userId: string) {
      return await accountsRepository.getAllAccountByUserId(userId);
    },

    async createNewAccount(userId: string, { name, openingBalance }: CreateAccountBody) {
      return await db.transaction(async (tx) => {
        const account = await accountsRepository.createNewAccountByUserId(userId, name, tx);
        await ledgerService.setOpeningBalance(userId, account.id, openingBalance, tx);

        return { ...account, openingBalance };
      });
    },

    async updateAccount(
      userId: string,
      accountId: string,
      { name, openingBalance }: UpdateAccountBody,
    ) {
      return await db.transaction(async (tx) => {
        // Before the opening balance: this locks the account, so concurrent edits wait
        const account = await accountsRepository.rename(accountId, userId, name, tx);

        if (!account) {
          throw new NotFoundError('Account not found', 'ACCOUNT_NOT_FOUND');
        }

        await ledgerService.setOpeningBalance(userId, accountId, openingBalance, tx);

        return { ...account, openingBalance };
      });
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

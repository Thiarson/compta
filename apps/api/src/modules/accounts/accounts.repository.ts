import { accounts, entryLines, journalEntries } from '@compta/db';
import { and, asc, eq, isNull, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { BUILT_IN_ACCOUNTS } from '../../constants/account.js';

import type { Database, DbTransaction } from '@compta/db';

const walletColumns = {
  id: accounts.id,
  name: sql<string>`${accounts.name}`,
};

const isActiveWalletOf = (userId: string) =>
  and(eq(accounts.userId, userId), eq(accounts.purpose, 'wallet'), eq(accounts.isActive, true));

export function buildAccountsRepository(db: Database['db']) {
  return {
    async createDefaults(userId: string, executor: Database['db'] | DbTransaction = db) {
      await executor
        .insert(accounts)
        .values([
          { userId, name: 'Personal', type: 'asset', purpose: 'wallet' },
          ...BUILT_IN_ACCOUNTS.map((account) => ({ userId, ...account })),
        ]);
    },

    async getAllAccountByUserId(userId: string) {
      const walletLine = alias(entryLines, 'wallet_line');
      const openingAccount = alias(accounts, 'opening_account');
      const opening = db
        .select({
          walletId: walletLine.accountId,
          amount: walletLine.amount,
          date: journalEntries.date,
        })
        .from(journalEntries)
        .innerJoin(entryLines, eq(entryLines.entryId, journalEntries.id))
        .innerJoin(
          openingAccount,
          and(eq(openingAccount.id, entryLines.accountId), eq(openingAccount.purpose, 'opening')),
        )
        .innerJoin(walletLine, eq(walletLine.entryId, journalEntries.id))
        .where(and(eq(journalEntries.userId, userId), isNull(journalEntries.deletedAt)))
        .as('opening');

      return db
        .select({
          ...walletColumns,
          openingBalance: { amount: opening.amount, date: opening.date },
        })
        .from(accounts)
        .leftJoin(opening, eq(opening.walletId, accounts.id))
        .where(isActiveWalletOf(userId))
        .orderBy(asc(accounts.createdAt), asc(accounts.id));
    },

    async createNewAccountByUserId(userId: string, name: string, tx: DbTransaction) {
      const [account] = await tx
        .insert(accounts)
        .values({ userId, name, type: 'asset', purpose: 'wallet' })
        .returning(walletColumns);

      return account;
    },

    async rename(id: string, userId: string, name: string, tx: DbTransaction) {
      const [account] = await tx
        .update(accounts)
        .set({ name })
        .where(and(eq(accounts.id, id), isActiveWalletOf(userId)))
        .returning(walletColumns);

      return account as typeof account | undefined;
    },

    /** Locks the user's active wallets so that concurrent deletes can't remove them all. */
    async lockActiveWallets(userId: string, tx: DbTransaction) {
      return tx
        .select({ id: accounts.id })
        .from(accounts)
        .where(isActiveWalletOf(userId))
        .orderBy(accounts.id)
        .for('update');
    },

    async softDelete(id: string, deletedAt: Date, tx: DbTransaction) {
      await tx.update(accounts).set({ isActive: false, deletedAt }).where(eq(accounts.id, id));
    },
  };
}

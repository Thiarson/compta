import { and, eq, exists, inArray, isNull, or } from 'drizzle-orm';
import { accounts, entryLines, journalEntries } from '@compta/db';

import type { TransactionType } from '@compta/contracts';
import type { BuiltInAccountKey } from '../../constants/account.js';
import type { Database, DbTransaction, NewEntryLine, NewJournalEntry } from '@compta/db';

type EntryDetails = Pick<NewJournalEntry, 'date' | 'description'>;

export function buildLedgerRepository(db: Database['db']) {
  return {
    /** Locks the wallet so that it can't be deleted before the entry is saved. */
    async lockActiveWallet(id: string, userId: string, tx: DbTransaction) {
      const [wallet] = await tx
        .select({ id: accounts.id })
        .from(accounts)
        .where(
          and(
            eq(accounts.id, id),
            eq(accounts.userId, userId),
            eq(accounts.purpose, 'wallet'),
            eq(accounts.isActive, true),
          ),
        )
        .for('share');

      return wallet as typeof wallet | undefined;
    },

    async getBuiltInAccount(key: BuiltInAccountKey, userId: string, tx: DbTransaction) {
      const [account] = await tx
        .select({ id: accounts.id })
        .from(accounts)
        .where(and(eq(accounts.userId, userId), eq(accounts.key, key)));

      return account;
    },

    /** An archived category is only found for an entry that already uses it. */
    async findCategory(
      id: string,
      type: TransactionType,
      userId: string,
      entryId: string,
      tx: DbTransaction,
    ) {
      const isUsedByEntry = exists(
        tx
          .select({ id: entryLines.id })
          .from(entryLines)
          .where(and(eq(entryLines.entryId, entryId), eq(entryLines.accountId, accounts.id))),
      );

      const [category] = await tx
        .select({ id: accounts.id })
        .from(accounts)
        .where(
          and(
            eq(accounts.id, id),
            eq(accounts.userId, userId),
            eq(accounts.purpose, 'category'),
            eq(accounts.type, type),
            isNull(accounts.key),
            or(eq(accounts.isActive, true), isUsedByEntry),
          ),
        );

      return category as typeof category | undefined;
    },

    async createEntry(data: NewJournalEntry, tx: DbTransaction) {
      const [entry] = await tx.insert(journalEntries).values(data).returning();

      return entry;
    },

    async createLines(lines: NewEntryLine[], tx: DbTransaction) {
      await tx.insert(entryLines).values(lines);
    },

    async deleteLines(entryId: string, tx: DbTransaction) {
      await tx.delete(entryLines).where(eq(entryLines.entryId, entryId));
    },

    async updateWalletEntry(
      id: string,
      userId: string,
      walletId: string,
      data: EntryDetails,
      tx: DbTransaction,
    ) {
      const [entry] = await tx
        .update(journalEntries)
        .set(data)
        .where(
          and(
            eq(journalEntries.id, id),
            eq(journalEntries.userId, userId),
            isNull(journalEntries.deletedAt),
            exists(
              tx
                .select({ id: entryLines.id })
                .from(entryLines)
                .where(
                  and(
                    eq(entryLines.entryId, journalEntries.id),
                    eq(entryLines.accountId, walletId),
                  ),
                ),
            ),
          ),
        )
        .returning();

      return entry as typeof entry | undefined;
    },

    async softDeleteEntry(id: string, userId: string) {
      const deleted = await db
        .update(journalEntries)
        .set({ deletedAt: new Date() })
        .where(
          and(
            eq(journalEntries.id, id),
            eq(journalEntries.userId, userId),
            isNull(journalEntries.deletedAt),
          ),
        )
        .returning({ id: journalEntries.id });

      return deleted.length > 0;
    },

    async softDeleteWalletEntries(walletId: string, deletedAt: Date, tx: DbTransaction) {
      await tx
        .update(journalEntries)
        .set({ deletedAt })
        .where(
          and(
            isNull(journalEntries.deletedAt),
            inArray(
              journalEntries.id,
              tx
                .select({ id: entryLines.entryId })
                .from(entryLines)
                .where(eq(entryLines.accountId, walletId)),
            ),
          ),
        );
    },
  };
}

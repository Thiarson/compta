import { and, eq, exists, gt, inArray, isNull, lt, not, or, sql } from 'drizzle-orm';
import { accounts, activities, entryLines, journalEntries, scheduledPayments } from '@compta/db';

import { isRepaymentLine } from './ledger.queries.js';

import type { SQL } from 'drizzle-orm';
import type { TransactionType } from '@compta/contracts';
import type { BuiltInAccountKey } from '../../constants/account.js';
import type { Database, DbTransaction, NewEntryLine, NewJournalEntry } from '@compta/db';

type EntryDetails = Pick<NewJournalEntry, 'date' | 'description'>;

export function buildLedgerRepository(db: Database['db']) {
  function hasLineOn(condition: SQL | undefined, executor: Database['db'] | DbTransaction) {
    return exists(
      executor
        .select({ id: entryLines.id })
        .from(entryLines)
        .innerJoin(accounts, eq(accounts.id, entryLines.accountId))
        .where(and(eq(entryLines.entryId, journalEntries.id), condition)),
    );
  }

  function isBetweenWallets(tx: DbTransaction) {
    return and(
      hasLineOn(and(eq(accounts.purpose, 'wallet'), lt(entryLines.amount, 0)), tx),
      hasLineOn(and(eq(accounts.purpose, 'wallet'), gt(entryLines.amount, 0)), tx),
    );
  }

  function isOpeningOf(walletId: string, userId: string, tx: DbTransaction) {
    return and(
      eq(journalEntries.userId, userId),
      isNull(journalEntries.deletedAt),
      hasLineOn(eq(accounts.id, walletId), tx),
      hasLineOn(eq(accounts.purpose, 'opening'), tx),
    );
  }

  async function updateEntry(
    id: string,
    userId: string,
    data: EntryDetails,
    condition: SQL | undefined,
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
          condition,
        ),
      )
      .returning();

    return entry as typeof entry | undefined;
  }

  return {
    /**
     * Locks the wallets so that they can't be deleted before the entry is saved. In id order, like
     * the deletion of a wallet, so that the two never wait for each other.
     */
    async lockActiveWallets(ids: string[], userId: string, tx: DbTransaction) {
      return tx
        .select({ id: accounts.id })
        .from(accounts)
        .where(
          and(
            inArray(accounts.id, ids),
            eq(accounts.userId, userId),
            eq(accounts.purpose, 'wallet'),
            eq(accounts.isActive, true),
          ),
        )
        .orderBy(accounts.id)
        .for('share');
    },

    async getBuiltInAccount(key: BuiltInAccountKey, userId: string, tx: DbTransaction) {
      const [account] = await tx
        .select({ id: accounts.id })
        .from(accounts)
        .where(and(eq(accounts.userId, userId), eq(accounts.key, key)));

      return account;
    },

    /** An archived category is only found for the entry or scheduled payment that already uses it. */
    async findCategory(
      id: string,
      type: TransactionType,
      userId: string,
      usedById: string | null,
      tx: DbTransaction,
    ) {
      const isInUse =
        usedById === null
          ? undefined
          : or(
              exists(
                tx
                  .select({ id: entryLines.id })
                  .from(entryLines)
                  .where(
                    and(eq(entryLines.entryId, usedById), eq(entryLines.accountId, accounts.id)),
                  ),
              ),
              exists(
                tx
                  .select({ id: scheduledPayments.id })
                  .from(scheduledPayments)
                  .where(
                    and(
                      eq(scheduledPayments.id, usedById),
                      eq(scheduledPayments.categoryId, accounts.id),
                    ),
                  ),
              ),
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
            or(eq(accounts.isActive, true), isInUse),
          ),
        );

      return category as typeof category | undefined;
    },

    /** An archived activity is only found for the entry or scheduled payment that already uses it. */
    async findActivity(id: string, userId: string, usedById: string | null, tx: DbTransaction) {
      const isInUse =
        usedById === null
          ? undefined
          : or(
              exists(
                tx
                  .select({ id: entryLines.id })
                  .from(entryLines)
                  .where(
                    and(eq(entryLines.entryId, usedById), eq(entryLines.activityId, activities.id)),
                  ),
              ),
              exists(
                tx
                  .select({ id: scheduledPayments.id })
                  .from(scheduledPayments)
                  .where(
                    and(
                      eq(scheduledPayments.id, usedById),
                      eq(scheduledPayments.activityId, activities.id),
                    ),
                  ),
              ),
            );

      const [activity] = await tx
        .select({ id: activities.id })
        .from(activities)
        .where(
          and(
            eq(activities.id, id),
            eq(activities.userId, userId),
            or(isNull(activities.archivedAt), isInUse),
          ),
        );

      return activity as typeof activity | undefined;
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

    /** Only for an entry with two lines, which stay opposite. */
    async resizeEntry(entryId: string, amount: number, tx: DbTransaction) {
      await tx
        .update(entryLines)
        .set({ amount: sql`sign(${entryLines.amount}) * ${amount}::bigint` })
        .where(eq(entryLines.entryId, entryId));
    },

    async moveEntry(entryId: string, date: string, tx: DbTransaction) {
      await tx.update(journalEntries).set({ date }).where(eq(journalEntries.id, entryId));
    },

    async updateWalletEntry(
      id: string,
      userId: string,
      walletId: string,
      data: EntryDetails,
      tx: DbTransaction,
    ) {
      const isInWallet = and(
        hasLineOn(eq(accounts.id, walletId), tx),
        hasLineOn(eq(accounts.purpose, 'category'), tx),
        not(hasLineOn(eq(accounts.purpose, 'debt'), tx)),
        not(isBetweenWallets(tx)!),
      );

      return updateEntry(id, userId, data, isInWallet, tx);
    },

    async updateTransferEntry(id: string, userId: string, data: EntryDetails, tx: DbTransaction) {
      const isBetweenActiveWallets = and(
        isBetweenWallets(tx),
        not(hasLineOn(and(eq(accounts.purpose, 'wallet'), eq(accounts.isActive, false)), tx)),
      );

      return updateEntry(id, userId, data, isBetweenActiveWallets, tx);
    },

    async updateOpeningEntry(walletId: string, userId: string, date: string, tx: DbTransaction) {
      const [entry] = await tx
        .update(journalEntries)
        .set({ date })
        .where(isOpeningOf(walletId, userId, tx))
        .returning();

      return entry as typeof entry | undefined;
    },

    async softDeleteOpeningEntry(walletId: string, userId: string, tx: DbTransaction) {
      await tx
        .update(journalEntries)
        .set({ deletedAt: new Date() })
        .where(isOpeningOf(walletId, userId, tx));
    },

    /**
     * The entries of a deleted wallet are kept, so they can't be deleted any more. An opening
     * balance is only changed with its wallet, and the entries of a debt with the debt.
     */
    async softDeleteEntry(id: string, userId: string) {
      const isLocked = hasLineOn(
        or(
          inArray(accounts.purpose, ['opening', 'debt']),
          and(eq(accounts.purpose, 'wallet'), eq(accounts.isActive, false)),
        ),
        db,
      );

      const deleted = await db
        .update(journalEntries)
        .set({ deletedAt: new Date() })
        .where(
          and(
            eq(journalEntries.id, id),
            eq(journalEntries.userId, userId),
            isNull(journalEntries.deletedAt),
            not(isLocked),
          ),
        )
        .returning({ id: journalEntries.id });

      return deleted.length > 0;
    },

    async softDeleteRepayment(id: string, debtId: string, userId: string) {
      const deleted = await db
        .update(journalEntries)
        .set({ deletedAt: new Date() })
        .where(
          and(
            eq(journalEntries.id, id),
            eq(journalEntries.userId, userId),
            isNull(journalEntries.deletedAt),
            hasLineOn(
              and(eq(accounts.id, debtId), eq(accounts.purpose, 'debt'), isRepaymentLine),
              db,
            ),
            not(hasLineOn(and(eq(accounts.purpose, 'wallet'), eq(accounts.isActive, false)), db)),
          ),
        )
        .returning({ id: journalEntries.id });

      return deleted.length > 0;
    },

    async softDeleteDebtEntries(debtId: string, userId: string, tx: DbTransaction) {
      await tx
        .update(journalEntries)
        .set({ deletedAt: new Date() })
        .where(
          and(
            eq(journalEntries.userId, userId),
            isNull(journalEntries.deletedAt),
            hasLineOn(eq(accounts.id, debtId), tx),
          ),
        );
    },
  };
}

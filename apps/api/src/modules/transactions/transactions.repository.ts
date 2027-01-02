import { and, desc, eq, gt, isNull, lt, ne, or, sql } from 'drizzle-orm';
import { accounts, entryLines, journalEntries } from '@compta/db';
import { linesOn } from '../ledger/ledger.queries.js';

import type { Database } from '@compta/db';
import type { AllTransactionResponse } from '@compta/contracts';

export function buildTransactionsRepository(db: Database['db']) {
  return {
    /**
     * One row per line that isn't on a wallet, so a repayment with interest gives two. A transfer
     * is read once, from the wallet it leaves, and its fees are expenses of that wallet. An expense
     * paid by someone else has no wallet, and a debt older than the records is left out, since no
     * money moved.
     */
    async getAllTransactionsByUserId(userId: string) {
      const wallet = linesOn(db, 'wallet', 'wallet');
      const destination = linesOn(db, 'wallet', 'destination');
      const debt = linesOn(db, 'debt', 'debt');
      const opening = linesOn(db, 'opening', 'opening');

      return db
        .select({
          id: journalEntries.id,
          accountId: wallet.accountId,
          accountName: wallet.name,
          isAccountActive: wallet.isActive,
          toAccountId: sql<
            string | null
          >`CASE WHEN ${accounts.purpose} = 'wallet' THEN ${accounts.id} END`,
          otherAccountName: accounts.name,
          isOtherAccountActive: accounts.isActive,
          isTransferFee: sql<boolean>`${destination.lineId} IS NOT NULL`,
          debtId: debt.accountId,
          // the built-in "uncategorized" accounts are never exposed
          categoryId: sql<
            string | null
          >`CASE WHEN ${accounts.purpose} = 'category' AND ${accounts.key} IS NULL THEN ${accounts.id} END`,
          activityId: entryLines.activityId,
          type: sql<AllTransactionResponse[number]['type']>`CASE ${accounts.purpose}
            WHEN 'wallet' THEN 'transfer'
            WHEN 'category' THEN ${accounts.type}::text
            ELSE ${accounts.purpose}
          END`,
          amount: sql`CASE WHEN ${accounts.purpose} IN ('opening', 'debt')
            THEN -${entryLines.amount}
            ELSE abs(${entryLines.amount})
          END`.mapWith(entryLines.amount),
          lineDescription: entryLines.description,
          description: sql<string | null>`coalesce(${journalEntries.description}, ${debt.name})`,
          date: journalEntries.date,
          createdAt: journalEntries.createdAt,
        })
        .from(journalEntries)
        .innerJoin(entryLines, eq(entryLines.entryId, journalEntries.id))
        .innerJoin(accounts, eq(accounts.id, entryLines.accountId))
        .leftJoin(
          wallet,
          and(
            eq(wallet.entryId, journalEntries.id),
            ne(wallet.lineId, entryLines.id),
            or(ne(accounts.type, 'expense'), lt(wallet.amount, 0)),
          ),
        )
        .leftJoin(
          destination,
          and(
            eq(destination.entryId, journalEntries.id),
            eq(accounts.type, 'expense'),
            gt(destination.amount, 0),
          ),
        )
        .leftJoin(debt, eq(debt.entryId, journalEntries.id))
        .leftJoin(opening, eq(opening.entryId, journalEntries.id))
        .where(
          and(
            eq(journalEntries.userId, userId),
            isNull(journalEntries.deletedAt),
            or(ne(accounts.purpose, 'wallet'), sql`${wallet.amount} < 0`),
            or(
              and(isNull(wallet.lineId), isNull(opening.lineId)),
              eq(wallet.isActive, true),
              and(eq(accounts.purpose, 'wallet'), eq(accounts.isActive, true)),
            ),
          ),
        )
        .orderBy((t) => [desc(t.date), desc(t.createdAt), entryLines.position]);
    },
  };
}

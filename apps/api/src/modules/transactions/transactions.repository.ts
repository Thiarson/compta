import { and, desc, eq, isNull, ne, or, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { accounts, entryLines, journalEntries } from '@compta/db';

import type { Database } from '@compta/db';
import type { AllTransactionResponse } from '@compta/contracts';

export function buildTransactionsRepository(db: Database['db']) {
  const walletLine = alias(entryLines, 'wallet_line');
  const wallet = alias(accounts, 'wallet');
  const otherLine = alias(entryLines, 'other_line');
  const other = alias(accounts, 'other');

  return {
    /** A transfer is read once, from the wallet it leaves. */
    async getAllTransactionsByUserId(userId: string) {
      return db
        .select({
          id: journalEntries.id,
          accountId: walletLine.accountId,
          accountName: sql<string>`${wallet.name}`,
          isAccountActive: wallet.isActive,
          toAccountId: sql<
            string | null
          >`CASE WHEN ${other.purpose} = 'wallet' THEN ${other.id} END`,
          otherAccountName: other.name,
          isOtherAccountActive: other.isActive,
          // the built-in "uncategorized" accounts are never exposed
          categoryId: sql<
            string | null
          >`CASE WHEN ${other.purpose} = 'category' AND ${other.key} IS NULL THEN ${other.id} END`,
          activityId: otherLine.activityId,
          type: sql<AllTransactionResponse[number]['type']>`CASE ${other.purpose}
            WHEN 'wallet' THEN 'transfer'
            WHEN 'opening' THEN 'opening'
            ELSE ${other.type}::text
          END`,
          amount: sql`CASE ${other.purpose}
            WHEN 'opening' THEN ${walletLine.amount}
            ELSE abs(${walletLine.amount})
          END`.mapWith(walletLine.amount),
          description: journalEntries.description,
          date: journalEntries.date,
          createdAt: journalEntries.createdAt,
        })
        .from(journalEntries)
        .innerJoin(walletLine, eq(walletLine.entryId, journalEntries.id))
        .innerJoin(wallet, and(eq(wallet.id, walletLine.accountId), eq(wallet.purpose, 'wallet')))
        .innerJoin(
          otherLine,
          and(eq(otherLine.entryId, journalEntries.id), ne(otherLine.id, walletLine.id)),
        )
        .innerJoin(other, eq(other.id, otherLine.accountId))
        .where(
          and(
            eq(journalEntries.userId, userId),
            isNull(journalEntries.deletedAt),
            or(ne(other.purpose, 'wallet'), sql`${walletLine.amount} < 0`),
            or(
              eq(wallet.isActive, true),
              and(eq(other.purpose, 'wallet'), eq(other.isActive, true)),
            ),
          ),
        )
        .orderBy((t) => [desc(t.date), desc(t.createdAt)]);
    },
  };
}

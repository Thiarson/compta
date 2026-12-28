import { and, desc, eq, isNull, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { accounts, activities, entryLines, journalEntries } from '@compta/db';

import type { Database } from '@compta/db';
import type { TransactionType } from '@compta/contracts';

export function buildTransactionsRepository(db: Database['db']) {
  const walletLine = alias(entryLines, 'wallet_line');
  const wallet = alias(accounts, 'wallet');
  const categoryLine = alias(entryLines, 'category_line');
  const category = alias(accounts, 'category');

  return {
    async getAllTransactionsByUserId(userId: string) {
      return db
        .select({
          id: journalEntries.id,
          accountId: walletLine.accountId,
          // the built-in "uncategorized" accounts are never exposed
          categoryId: sql<string | null>`CASE WHEN ${category.key} IS NULL THEN ${category.id} END`,
          categoryName: category.name,
          activityId: categoryLine.activityId,
          activityName: activities.name,
          type: sql<TransactionType>`${category.type}`,
          amount: sql`abs(${walletLine.amount})`.mapWith(walletLine.amount),
          description: journalEntries.description,
          date: journalEntries.date,
          createdAt: journalEntries.createdAt,
        })
        .from(journalEntries)
        .innerJoin(walletLine, eq(walletLine.entryId, journalEntries.id))
        .innerJoin(wallet, and(eq(wallet.id, walletLine.accountId), eq(wallet.purpose, 'wallet')))
        .innerJoin(categoryLine, eq(categoryLine.entryId, journalEntries.id))
        .innerJoin(
          category,
          and(eq(category.id, categoryLine.accountId), eq(category.purpose, 'category')),
        )
        .leftJoin(activities, eq(activities.id, categoryLine.activityId))
        .where(
          and(
            eq(journalEntries.userId, userId),
            isNull(journalEntries.deletedAt),
            eq(wallet.isActive, true),
          ),
        )
        .orderBy((t) => [desc(t.date), desc(t.createdAt)]);
    },
  };
}

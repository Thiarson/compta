import { and, asc, eq, isNull } from 'drizzle-orm';
import { accounts, transactions } from '@compta/db';

import type { Database } from '@compta/db';

export function buildExportRepository(db: Database['db']) {
  return {
    async findAccountsByUserId(userId: string) {
      return db
        .select({ id: accounts.id, category: accounts.category })
        .from(accounts)
        .where(and(eq(accounts.userId, userId), eq(accounts.isActive, true)))
        .orderBy(asc(accounts.createdAt), asc(accounts.id));
    },

    async findTransactionsByUserId(userId: string) {
      return db
        .select({
          accountId: transactions.accountId,
          type: transactions.type,
          amount: transactions.amount,
          description: transactions.description,
          date: transactions.date,
        })
        .from(transactions)
        .innerJoin(accounts, eq(transactions.accountId, accounts.id))
        .where(
          and(
            eq(accounts.userId, userId),
            eq(accounts.isActive, true),
            isNull(transactions.deletedAt),
          ),
        )
        .orderBy(asc(transactions.date), asc(transactions.createdAt));
    },
  };
}

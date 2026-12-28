import { accounts, activities, entryLines, journalEntries } from '@compta/db';
import { and, asc, eq, isNull, or, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';

import type { Database, DbTransaction } from '@compta/db';
import type { CreateActivityBody, TransactionType } from '@compta/contracts';

const activityColumns = {
  id: activities.id,
  parentId: activities.parentId,
  name: activities.name,
  isArchived: sql<boolean>`${activities.archivedAt} IS NOT NULL`,
};

const isActiveActivityOf = (userId: string) =>
  and(eq(activities.userId, userId), isNull(activities.archivedAt));

function isInPeriod(period: string) {
  const [year, month] = period.split('-');
  const firstDay = `${year}-${month ?? '01'}-01`;
  const length = month ? '1 month' : '1 year';

  return and(
    sql`${journalEntries.date} >= ${firstDay}::date`,
    sql`${journalEntries.date} < ${firstDay}::date + ${length}::interval`,
  );
}

export function buildActivitiesRepository(db: Database['db']) {
  const reported = alias(activities, 'reported');
  const category = alias(accounts, 'category');

  return {
    async getAllByUserId(userId: string) {
      return db
        .select(activityColumns)
        .from(activities)
        .where(eq(activities.userId, userId))
        .orderBy(asc(activities.createdAt), asc(activities.id));
    },

    /** Locks the parent so that it can't be archived before its child is saved. */
    async lockActiveParent(id: string, userId: string, tx: DbTransaction) {
      const [parent] = await tx
        .select({ id: activities.id })
        .from(activities)
        .where(and(eq(activities.id, id), isNull(activities.parentId), isActiveActivityOf(userId)))
        .for('share');

      return parent as typeof parent | undefined;
    },

    async create(userId: string, { name, parentId }: CreateActivityBody, tx: DbTransaction) {
      const [activity] = await tx
        .insert(activities)
        .values({ userId, name, parentId })
        .returning(activityColumns);

      return activity;
    },

    async rename(id: string, userId: string, name: string) {
      const [activity] = await db
        .update(activities)
        .set({ name })
        .where(and(eq(activities.id, id), isActiveActivityOf(userId)))
        .returning(activityColumns);

      return activity as typeof activity | undefined;
    },

    async archive(id: string, userId: string, archivedAt: Date, tx: DbTransaction) {
      const archived = await tx
        .update(activities)
        .set({ archivedAt })
        .where(and(eq(activities.id, id), isActiveActivityOf(userId)))
        .returning({ id: activities.id });

      return archived.length > 0;
    },

    async archiveChildren(parentId: string, userId: string, archivedAt: Date, tx: DbTransaction) {
      await tx
        .update(activities)
        .set({ archivedAt })
        .where(and(eq(activities.parentId, parentId), isActiveActivityOf(userId)));
    },

    /** Includes the entries of deleted wallets: closing one must not change past results. */
    async getReport(userId: string, period?: string) {
      return (
        db
          .select({
            activityId: reported.id,
            // the built-in "uncategorized" accounts are never exposed
            categoryId: sql<
              string | null
            >`CASE WHEN ${category.key} IS NULL THEN ${category.id} END`,
            type: sql<TransactionType>`${category.type}`,
            amount: sql`abs(sum(${entryLines.amount}))`.mapWith(Number),
          })
          .from(entryLines)
          .innerJoin(journalEntries, eq(journalEntries.id, entryLines.entryId))
          .innerJoin(
            category,
            and(eq(category.id, entryLines.accountId), eq(category.purpose, 'category')),
          )
          .innerJoin(activities, eq(activities.id, entryLines.activityId))
          // each line counts for its activity, and for the parent of that activity
          .innerJoin(
            reported,
            or(eq(reported.id, activities.id), eq(reported.id, activities.parentId)),
          )
          .where(
            and(
              eq(journalEntries.userId, userId),
              isNull(journalEntries.deletedAt),
              period ? isInPeriod(period) : undefined,
            ),
          )
          .groupBy(reported.id, category.id)
      );
    },
  };
}

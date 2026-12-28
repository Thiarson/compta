import { accounts, activities, entryLines, journalEntries } from '@compta/db';
import { and, asc, eq, inArray, isNull, or, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { linesOn } from '../ledger/ledger.queries.js';

import type { Database, DbTransaction } from '@compta/db';
import type { ActivityReportResponse, CreateActivityBody } from '@compta/contracts';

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
  const account = alias(accounts, 'account');

  // the built-in "uncategorized" accounts are never exposed
  const categoryId = sql<
    string | null
  >`CASE WHEN ${account.purpose} = 'category' AND ${account.key} IS NULL THEN ${account.id} END`;
  const type = sql<
    ActivityReportResponse[number]['type']
  >`CASE WHEN ${account.purpose} = 'debt' THEN 'debt' ELSE ${account.type}::text END`;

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
      const opening = linesOn(db, 'opening', 'opening');

      return (
        db
          .select({
            activityId: reported.id,
            categoryId,
            type,
            amount:
              sql`CASE WHEN ${type} = 'expense' THEN 1 ELSE -1 END * sum(${entryLines.amount})`.mapWith(
                Number,
              ),
          })
          .from(entryLines)
          .innerJoin(journalEntries, eq(journalEntries.id, entryLines.entryId))
          .leftJoin(opening, eq(opening.entryId, journalEntries.id))
          .innerJoin(
            account,
            and(
              eq(account.id, entryLines.accountId),
              inArray(account.purpose, ['category', 'debt']),
            ),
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
              // a debt older than the records brought no money in or out
              isNull(opening.lineId),
              period ? isInPeriod(period) : undefined,
            ),
          )
          .groupBy(reported.id, categoryId, type)
      );
    },
  };
}

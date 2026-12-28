import { accounts, entryLines, journalEntries, projectMoves, projects } from '@compta/db';
import { and, asc, eq, isNull, sql } from 'drizzle-orm';

import type { Database, DbTransaction, NewProjectMove } from '@compta/db';
import type { CreateProjectBody, UpdateProjectBody } from '@compta/contracts';

const projectColumns = {
  id: projects.id,
  name: projects.name,
  kind: projects.kind,
  amount: projects.amount,
  targetDate: projects.targetDate,
  finishedOn: projects.finishedOn,
};

const isProjectOf = (id: string, userId: string) =>
  and(eq(projects.id, id), eq(projects.userId, userId));

const isOpenProjectOf = (id: string, userId: string) =>
  and(isProjectOf(id, userId), isNull(projects.finishedOn));

export function buildProjectsRepository(db: Database['db']) {
  return {
    /** Monthly savings first, then the soonest target date. */
    async getAllByUserId(userId: string) {
      return db
        .select(projectColumns)
        .from(projects)
        .where(eq(projects.userId, userId))
        .orderBy(
          asc(projects.kind),
          sql`${projects.targetDate} NULLS LAST`,
          asc(projects.createdAt),
          asc(projects.id),
        );
    },

    async getMovesByUserId(userId: string) {
      return db
        .select({
          id: projectMoves.id,
          projectId: projectMoves.projectId,
          amount: projectMoves.amount,
          date: projectMoves.date,
        })
        .from(projectMoves)
        .where(eq(projectMoves.userId, userId))
        .orderBy(asc(projectMoves.date), asc(projectMoves.createdAt));
    },

    async create(userId: string, data: CreateProjectBody) {
      const [project] = await db
        .insert(projects)
        .values({ ...data, userId })
        .returning(projectColumns);

      return project;
    },

    async update(id: string, userId: string, data: UpdateProjectBody) {
      const updated = await db
        .update(projects)
        .set(data)
        .where(isOpenProjectOf(id, userId))
        .returning({ id: projects.id });

      return updated.length > 0;
    },

    async delete(id: string, userId: string) {
      const deleted = await db
        .delete(projects)
        .where(isProjectOf(id, userId))
        .returning({ id: projects.id });

      return deleted.length > 0;
    },

    /**
     * Locks every open project of the user, so that moves wait for each other: they share the money
     * in the wallets.
     */
    async lockOpenProjects(userId: string, tx: DbTransaction) {
      return tx
        .select({ id: projects.id, name: projects.name, kind: projects.kind })
        .from(projects)
        .where(and(eq(projects.userId, userId), isNull(projects.finishedOn)))
        .orderBy(projects.id)
        .for('update');
    },

    async getSaved(id: string, tx: DbTransaction) {
      const [{ saved }] = await tx
        .select({ saved: sql`coalesce(sum(${projectMoves.amount}), 0)`.mapWith(Number) })
        .from(projectMoves)
        .where(eq(projectMoves.projectId, id));

      return saved;
    },

    /** What the wallets hold, less what is set aside for open projects. */
    async getFreeMoney(userId: string, tx: DbTransaction) {
      const [{ balance }] = await tx
        .select({ balance: sql`coalesce(sum(${entryLines.amount}), 0)`.mapWith(Number) })
        .from(entryLines)
        .innerJoin(journalEntries, eq(journalEntries.id, entryLines.entryId))
        .innerJoin(accounts, eq(accounts.id, entryLines.accountId))
        .where(
          and(
            eq(journalEntries.userId, userId),
            isNull(journalEntries.deletedAt),
            eq(accounts.purpose, 'wallet'),
            eq(accounts.isActive, true),
          ),
        );
      const [{ setAside }] = await tx
        .select({ setAside: sql`coalesce(sum(${projectMoves.amount}), 0)`.mapWith(Number) })
        .from(projectMoves)
        .innerJoin(projects, eq(projects.id, projectMoves.projectId))
        .where(and(eq(projectMoves.userId, userId), isNull(projects.finishedOn)));

      return balance - setAside;
    },

    async createMove(move: NewProjectMove, tx: DbTransaction) {
      await tx.insert(projectMoves).values(move);
    },

    async getMove(id: string, projectId: string, tx: DbTransaction) {
      const [move] = await tx
        .select({ amount: projectMoves.amount })
        .from(projectMoves)
        .where(and(eq(projectMoves.id, id), eq(projectMoves.projectId, projectId)));

      return move as typeof move | undefined;
    },

    async deleteMove(id: string, tx: DbTransaction) {
      await tx.delete(projectMoves).where(eq(projectMoves.id, id));
    },

    async finish(id: string, finishedOn: string, tx: DbTransaction) {
      await tx.update(projects).set({ finishedOn }).where(eq(projects.id, id));
    },
  };
}

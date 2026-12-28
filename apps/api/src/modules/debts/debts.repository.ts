import { accounts, debts, entryLines, journalEntries } from '@compta/db';
import { and, asc, eq, isNull, not, sql } from 'drizzle-orm';
import { isRepaymentLine, linesOn } from '../ledger/ledger.queries.js';

import type { SQL } from 'drizzle-orm';
import type { Database, DbTransaction } from '@compta/db';
import type { DebtKind, UpdateDebtBody } from '@compta/contracts';

type DebtDetails = Omit<UpdateDebtBody, 'amount' | 'date'>;

export type DebtRow = Awaited<
  ReturnType<ReturnType<typeof buildDebtsRepository>['getAllByUserId']>
>[number];

const isActiveDebtOf = (userId: string) =>
  and(eq(accounts.userId, userId), eq(accounts.purpose, 'debt'), eq(accounts.isActive, true));

export function buildDebtsRepository(db: Database['db']) {
  function selectDebts(condition: SQL | undefined, executor: Database['db'] | DbTransaction) {
    const wallet = linesOn(db, 'wallet', 'wallet');
    const category = linesOn(db, 'category', 'category');

    return executor
      .select({
        id: accounts.id,
        entryId: journalEntries.id,
        kind: sql<DebtKind>`CASE
          WHEN ${accounts.type} = 'asset' THEN 'lent'
          WHEN ${category.lineId} IS NOT NULL THEN 'paid_for_me'
          ELSE 'borrowed'
        END`,
        name: sql<string>`${accounts.name}`,
        amount: sql`abs(${entryLines.amount})`.mapWith(entryLines.amount),
        date: journalEntries.date,
        accountId: wallet.accountId,
        activityId: entryLines.activityId,
        dueDate: debts.dueDate,
        note: debts.note,
      })
      .from(accounts)
      .innerJoin(debts, eq(debts.accountId, accounts.id))
      .innerJoin(entryLines, eq(entryLines.accountId, accounts.id))
      .innerJoin(
        journalEntries,
        and(eq(journalEntries.id, entryLines.entryId), isNull(journalEntries.deletedAt)),
      )
      .leftJoin(wallet, eq(wallet.entryId, journalEntries.id))
      .leftJoin(category, eq(category.entryId, journalEntries.id))
      .where(and(condition, not(isRepaymentLine)));
  }

  return {
    async getAllByUserId(userId: string) {
      return selectDebts(isActiveDebtOf(userId), db).orderBy(
        sql`${debts.dueDate} NULLS LAST`,
        asc(debts.createdAt),
        asc(accounts.id),
      );
    },

    async getRepaymentsByUserId(userId: string) {
      const wallet = linesOn(db, 'wallet', 'wallet');

      return db
        .select({
          id: journalEntries.id,
          debtId: accounts.id,
          accountId: wallet.accountId,
          amount: sql`abs(${entryLines.amount})`.mapWith(entryLines.amount),
          interest: sql`abs(${wallet.amount}) - abs(${entryLines.amount})`.mapWith(
            entryLines.amount,
          ),
          date: journalEntries.date,
        })
        .from(accounts)
        .innerJoin(entryLines, eq(entryLines.accountId, accounts.id))
        .innerJoin(
          journalEntries,
          and(eq(journalEntries.id, entryLines.entryId), isNull(journalEntries.deletedAt)),
        )
        .innerJoin(wallet, eq(wallet.entryId, journalEntries.id))
        .where(and(isActiveDebtOf(userId), isRepaymentLine))
        .orderBy(asc(journalEntries.date), asc(journalEntries.createdAt));
    },

    /** Locks the debt so that concurrent repayments wait for each other. */
    async lock(id: string, userId: string, tx: DbTransaction) {
      const locked = await tx
        .select({ id: accounts.id })
        .from(accounts)
        .where(and(eq(accounts.id, id), isActiveDebtOf(userId)))
        .for('update');

      return locked.length > 0;
    },

    async getOne(id: string, userId: string, tx: DbTransaction) {
      const [debt] = await selectDebts(and(eq(accounts.id, id), isActiveDebtOf(userId)), tx);

      return debt;
    },

    async getRemaining(id: string, tx: DbTransaction) {
      const [{ remaining }] = await tx
        .select({ remaining: sql`abs(sum(${entryLines.amount}))`.mapWith(Number) })
        .from(entryLines)
        .innerJoin(
          journalEntries,
          and(eq(journalEntries.id, entryLines.entryId), isNull(journalEntries.deletedAt)),
        )
        .where(eq(entryLines.accountId, id));

      return remaining;
    },

    async create(
      userId: string,
      type: 'asset' | 'liability',
      { name, dueDate, note }: DebtDetails,
      tx: DbTransaction,
    ) {
      const [{ id }] = await tx
        .insert(accounts)
        .values({ userId, name, type, purpose: 'debt' })
        .returning({ id: accounts.id });
      await tx.insert(debts).values({ accountId: id, userId, dueDate, note });

      return id;
    },

    /** The caller must have locked the debt. */
    async update(
      id: string,
      userId: string,
      { name, dueDate, note }: DebtDetails,
      tx: DbTransaction,
    ) {
      await tx
        .update(accounts)
        .set({ name })
        .where(and(eq(accounts.id, id), isActiveDebtOf(userId)));
      await tx.update(debts).set({ dueDate, note }).where(eq(debts.accountId, id));
    },

    async softDelete(id: string, userId: string, tx: DbTransaction) {
      const deleted = await tx
        .update(accounts)
        .set({ isActive: false, deletedAt: new Date() })
        .where(and(eq(accounts.id, id), isActiveDebtOf(userId)))
        .returning({ id: accounts.id });

      return deleted.length > 0;
    },
  };
}

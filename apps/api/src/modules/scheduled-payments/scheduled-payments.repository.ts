import { scheduledPayments } from '@compta/db';
import { and, asc, eq, sql } from 'drizzle-orm';

import type { Database, DbTransaction } from '@compta/db';
import type { CreateScheduledPaymentBody, UpdateScheduledPaymentBody } from '@compta/contracts';

const paymentColumns = {
  id: scheduledPayments.id,
  name: scheduledPayments.name,
  amount: scheduledPayments.amount,
  isApproximate: scheduledPayments.isApproximate,
  repeat: scheduledPayments.repeat,
  dueDate: scheduledPayments.dueDate,
  dueDay: scheduledPayments.dueDay,
  categoryId: scheduledPayments.categoryId,
  activityId: scheduledPayments.activityId,
};

const dayOf = (isoDate: string) => Number(isoDate.slice(8));

const isPaymentOf = (id: string, userId: string) =>
  and(eq(scheduledPayments.id, id), eq(scheduledPayments.userId, userId));

export function buildScheduledPaymentsRepository(db: Database['db']) {
  return {
    async getAllByUserId(userId: string) {
      return db
        .select(paymentColumns)
        .from(scheduledPayments)
        .where(eq(scheduledPayments.userId, userId))
        .orderBy(asc(scheduledPayments.dueDate), asc(scheduledPayments.createdAt));
    },

    /** Locks the payment so that the same due date can't be paid twice at once. */
    async lock(id: string, userId: string, tx: DbTransaction) {
      const [payment] = await tx
        .select(paymentColumns)
        .from(scheduledPayments)
        .where(isPaymentOf(id, userId))
        .for('update');

      return payment as typeof payment | undefined;
    },

    async create(userId: string, data: CreateScheduledPaymentBody, tx: DbTransaction) {
      const [payment] = await tx
        .insert(scheduledPayments)
        .values({ ...data, userId, dueDay: dayOf(data.dueDate) })
        .returning(paymentColumns);

      return payment;
    },

    /** Only a new due date changes the original day of the month. */
    async update(id: string, userId: string, data: UpdateScheduledPaymentBody, tx: DbTransaction) {
      const [payment] = await tx
        .update(scheduledPayments)
        .set({
          ...data,
          dueDay: sql`CASE WHEN ${scheduledPayments.dueDate} = ${data.dueDate}
            THEN ${scheduledPayments.dueDay} ELSE ${dayOf(data.dueDate)} END`,
        })
        .where(isPaymentOf(id, userId))
        .returning(paymentColumns);

      return payment as typeof payment | undefined;
    },

    async moveDueDate(id: string, dueDate: string, tx: DbTransaction) {
      await tx.update(scheduledPayments).set({ dueDate }).where(eq(scheduledPayments.id, id));
    },

    async delete(id: string, userId: string, executor: Database['db'] | DbTransaction = db) {
      const deleted = await executor
        .delete(scheduledPayments)
        .where(isPaymentOf(id, userId))
        .returning({ id: scheduledPayments.id });

      return deleted.length > 0;
    },
  };
}

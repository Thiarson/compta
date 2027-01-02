import { nextDueDate } from '@compta/contracts';
import { ConflictError, NotFoundError } from '../../utils/http-error.js';

import type { Database } from '@compta/db';
import type {
  CreateScheduledPaymentBody,
  PayScheduledPaymentBody,
  UpdateScheduledPaymentBody,
} from '@compta/contracts';
import type { buildLedgerService } from '../ledger/ledger.service.js';
import type { buildScheduledPaymentsRepository } from './scheduled-payments.repository.js';

type LedgerService = ReturnType<typeof buildLedgerService>;
type ScheduledPaymentsRepository = ReturnType<typeof buildScheduledPaymentsRepository>;

const notFound = () =>
  new NotFoundError('Scheduled payment not found', 'SCHEDULED_PAYMENT_NOT_FOUND');

export function buildScheduledPaymentsService(
  db: Database['db'],
  scheduledPaymentsRepository: ScheduledPaymentsRepository,
  ledgerService: LedgerService,
) {
  return {
    async getAllUserPayments(userId: string) {
      return await scheduledPaymentsRepository.getAllByUserId(userId);
    },

    async createPayment(userId: string, data: CreateScheduledPaymentBody) {
      return await db.transaction(async (tx) => {
        await ledgerService.checkLabels(userId, { ...data, type: 'expense' }, null, tx);

        return await scheduledPaymentsRepository.create(userId, data, tx);
      });
    },

    async updatePayment(userId: string, paymentId: string, data: UpdateScheduledPaymentBody) {
      return await db.transaction(async (tx) => {
        await ledgerService.checkLabels(userId, { ...data, type: 'expense' }, paymentId, tx);

        const payment = await scheduledPaymentsRepository.update(paymentId, userId, data, tx);
        if (!payment) throw notFound();

        return payment;
      });
    },

    async deletePayment(userId: string, paymentId: string) {
      const deleted = await scheduledPaymentsRepository.delete(paymentId, userId);

      if (!deleted) throw notFound();
    },

    async pay(
      userId: string,
      paymentId: string,
      { accountId, amount, date, dueDate }: PayScheduledPaymentBody,
    ) {
      await db.transaction(async (tx) => {
        const payment = await scheduledPaymentsRepository.lock(paymentId, userId, tx);
        if (!payment) throw notFound();

        if (payment.dueDate !== dueDate) {
          throw new ConflictError(
            'This payment was already paid or changed',
            'SCHEDULED_PAYMENT_CHANGED',
          );
        }

        const { name, categoryId, activityId } = payment;
        await ledgerService.createExpense(
          userId,
          paymentId,
          {
            accountId,
            activityId,
            lines: [{ categoryId, amount, description: null }],
            description: name,
            date,
          },
          tx,
        );

        const next = nextDueDate(payment);
        if (next) await scheduledPaymentsRepository.moveDueDate(paymentId, next, tx);
        else await scheduledPaymentsRepository.delete(paymentId, userId, tx);
      });
    },
  };
}

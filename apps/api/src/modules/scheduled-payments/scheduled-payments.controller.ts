import { getUserId } from '../../utils/get-user-id.js';

import type { FastifyReply, FastifyRequest } from 'fastify';
import type { buildScheduledPaymentsService } from './scheduled-payments.service.js';
import type {
  AllScheduledPaymentsResponse,
  CreateScheduledPaymentBody,
  CreateScheduledPaymentResponse,
  DeleteScheduledPaymentParams,
  DeleteScheduledPaymentResponse,
  PayScheduledPaymentBody,
  PayScheduledPaymentParams,
  PayScheduledPaymentResponse,
  UpdateScheduledPaymentBody,
  UpdateScheduledPaymentParams,
  UpdateScheduledPaymentResponse,
} from '@compta/contracts';

type ScheduledPaymentsService = ReturnType<typeof buildScheduledPaymentsService>;

export interface AllScheduledPaymentsRoute {
  Reply: AllScheduledPaymentsResponse;
}

export interface CreateScheduledPaymentRoute {
  Body: CreateScheduledPaymentBody;
  Reply: CreateScheduledPaymentResponse;
}

export interface UpdateScheduledPaymentRoute {
  Params: UpdateScheduledPaymentParams;
  Body: UpdateScheduledPaymentBody;
  Reply: UpdateScheduledPaymentResponse;
}

export interface DeleteScheduledPaymentRoute {
  Params: DeleteScheduledPaymentParams;
  Reply: DeleteScheduledPaymentResponse;
}

export interface PayScheduledPaymentRoute {
  Params: PayScheduledPaymentParams;
  Body: PayScheduledPaymentBody;
  Reply: PayScheduledPaymentResponse;
}

export function buildScheduledPaymentsController(
  scheduledPaymentsService: ScheduledPaymentsService,
) {
  return {
    async allPayments(
      request: FastifyRequest<AllScheduledPaymentsRoute>,
      reply: FastifyReply<AllScheduledPaymentsRoute>,
    ) {
      const userId = getUserId(request);

      const payments = await scheduledPaymentsService.getAllUserPayments(userId);

      return reply.send(payments);
    },

    async createPayment(
      request: FastifyRequest<CreateScheduledPaymentRoute>,
      reply: FastifyReply<CreateScheduledPaymentRoute>,
    ) {
      const userId = getUserId(request);
      const { name, amount, isApproximate, repeat, dueDate, categoryId, activityId } = request.body;

      const payment = await scheduledPaymentsService.createPayment(userId, {
        name,
        amount,
        isApproximate,
        repeat,
        dueDate,
        categoryId,
        activityId,
      });

      return reply.code(201).send(payment);
    },

    async updatePayment(
      request: FastifyRequest<UpdateScheduledPaymentRoute>,
      reply: FastifyReply<UpdateScheduledPaymentRoute>,
    ) {
      const userId = getUserId(request);
      const { name, amount, isApproximate, repeat, dueDate, categoryId, activityId } = request.body;

      const payment = await scheduledPaymentsService.updatePayment(userId, request.params.id, {
        name,
        amount,
        isApproximate,
        repeat,
        dueDate,
        categoryId,
        activityId,
      });

      return reply.code(200).send(payment);
    },

    async deletePayment(
      request: FastifyRequest<DeleteScheduledPaymentRoute>,
      reply: FastifyReply<DeleteScheduledPaymentRoute>,
    ) {
      const userId = getUserId(request);

      await scheduledPaymentsService.deletePayment(userId, request.params.id);

      return reply.code(204).send();
    },

    async pay(
      request: FastifyRequest<PayScheduledPaymentRoute>,
      reply: FastifyReply<PayScheduledPaymentRoute>,
    ) {
      const userId = getUserId(request);

      await scheduledPaymentsService.pay(userId, request.params.id, request.body);

      return reply.code(204).send();
    },
  };
}

import {
  allScheduledPaymentsResponseSchema,
  createScheduledPaymentBodySchema,
  createScheduledPaymentResponseSchema,
  deleteScheduledPaymentParamsSchema,
  deleteScheduledPaymentResponseSchema,
  payScheduledPaymentBodySchema,
  payScheduledPaymentParamsSchema,
  payScheduledPaymentResponseSchema,
  updateScheduledPaymentBodySchema,
  updateScheduledPaymentParamsSchema,
  updateScheduledPaymentResponseSchema,
} from '@compta/contracts';
import { buildLedgerRepository } from '../ledger/ledger.repository.js';
import { buildLedgerService } from '../ledger/ledger.service.js';
import { buildScheduledPaymentsController } from './scheduled-payments.controller.js';
import { buildScheduledPaymentsRepository } from './scheduled-payments.repository.js';
import { buildScheduledPaymentsService } from './scheduled-payments.service.js';

import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import type {
  AllScheduledPaymentsRoute,
  CreateScheduledPaymentRoute,
  DeleteScheduledPaymentRoute,
  PayScheduledPaymentRoute,
  UpdateScheduledPaymentRoute,
} from './scheduled-payments.controller.js';

const scheduledPaymentsRoute: FastifyPluginAsyncTypebox = async (app) => {
  const scheduledPaymentsRepository = buildScheduledPaymentsRepository(app.db);
  const ledgerService = buildLedgerService(app.db, buildLedgerRepository(app.db));
  const scheduledPaymentsService = buildScheduledPaymentsService(
    app.db,
    scheduledPaymentsRepository,
    ledgerService,
  );
  const scheduledPaymentsController = buildScheduledPaymentsController(scheduledPaymentsService);

  app.get<AllScheduledPaymentsRoute>(
    '/',
    {
      schema: { response: allScheduledPaymentsResponseSchema },
      preHandler: [app.authenticate],
    },
    scheduledPaymentsController.allPayments,
  );

  app.post<CreateScheduledPaymentRoute>(
    '/',
    {
      schema: {
        body: createScheduledPaymentBodySchema,
        response: createScheduledPaymentResponseSchema,
      },
      preHandler: [app.authenticate],
    },
    scheduledPaymentsController.createPayment,
  );

  app.put<UpdateScheduledPaymentRoute>(
    '/:id',
    {
      schema: {
        params: updateScheduledPaymentParamsSchema,
        body: updateScheduledPaymentBodySchema,
        response: updateScheduledPaymentResponseSchema,
      },
      preHandler: [app.authenticate],
    },
    scheduledPaymentsController.updatePayment,
  );

  app.delete<DeleteScheduledPaymentRoute>(
    '/:id',
    {
      schema: {
        params: deleteScheduledPaymentParamsSchema,
        response: deleteScheduledPaymentResponseSchema,
      },
      preHandler: [app.authenticate],
    },
    scheduledPaymentsController.deletePayment,
  );

  app.post<PayScheduledPaymentRoute>(
    '/:id/pay',
    {
      schema: {
        params: payScheduledPaymentParamsSchema,
        body: payScheduledPaymentBodySchema,
        response: payScheduledPaymentResponseSchema,
      },
      preHandler: [app.authenticate],
    },
    scheduledPaymentsController.pay,
  );
};

export default scheduledPaymentsRoute;

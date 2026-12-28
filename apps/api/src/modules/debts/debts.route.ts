import {
  allDebtsResponseSchema,
  createDebtResponseSchema,
  createLoanBodySchema,
  createPaidForMeBodySchema,
  deleteDebtParamsSchema,
  deleteDebtResponseSchema,
  deleteRepaymentParamsSchema,
  deleteRepaymentResponseSchema,
  repayDebtBodySchema,
  repayDebtParamsSchema,
  repayDebtResponseSchema,
  updateDebtBodySchema,
  updateDebtParamsSchema,
  updateDebtResponseSchema,
} from '@compta/contracts';
import { buildLedgerRepository } from '../ledger/ledger.repository.js';
import { buildLedgerService } from '../ledger/ledger.service.js';
import { buildDebtsController } from './debts.controller.js';
import { buildDebtsRepository } from './debts.repository.js';
import { buildDebtsService } from './debts.service.js';

import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import type {
  AllDebtsRoute,
  CreateLoanRoute,
  CreatePaidForMeRoute,
  DeleteDebtRoute,
  DeleteRepaymentRoute,
  RepayDebtRoute,
  UpdateDebtRoute,
} from './debts.controller.js';

const debtsRoute: FastifyPluginAsyncTypebox = async (app) => {
  const debtsRepository = buildDebtsRepository(app.db);
  const ledgerService = buildLedgerService(app.db, buildLedgerRepository(app.db));
  const debtsService = buildDebtsService(app.db, debtsRepository, ledgerService);
  const debtsController = buildDebtsController(debtsService);

  app.get<AllDebtsRoute>(
    '/',
    {
      schema: { response: allDebtsResponseSchema },
      preHandler: [app.authenticate],
    },
    debtsController.allDebts,
  );

  app.post<CreateLoanRoute>(
    '/loans',
    {
      schema: { body: createLoanBodySchema, response: createDebtResponseSchema },
      preHandler: [app.authenticate],
    },
    debtsController.createLoan,
  );

  app.post<CreatePaidForMeRoute>(
    '/paid-for-me',
    {
      schema: { body: createPaidForMeBodySchema, response: createDebtResponseSchema },
      preHandler: [app.authenticate],
    },
    debtsController.createPaidForMe,
  );

  app.put<UpdateDebtRoute>(
    '/:id',
    {
      schema: {
        params: updateDebtParamsSchema,
        body: updateDebtBodySchema,
        response: updateDebtResponseSchema,
      },
      preHandler: [app.authenticate],
    },
    debtsController.updateDebt,
  );

  app.delete<DeleteDebtRoute>(
    '/:id',
    {
      schema: { params: deleteDebtParamsSchema, response: deleteDebtResponseSchema },
      preHandler: [app.authenticate],
    },
    debtsController.deleteDebt,
  );

  app.post<RepayDebtRoute>(
    '/:id/repayments',
    {
      schema: {
        params: repayDebtParamsSchema,
        body: repayDebtBodySchema,
        response: repayDebtResponseSchema,
      },
      preHandler: [app.authenticate],
    },
    debtsController.repay,
  );

  app.delete<DeleteRepaymentRoute>(
    '/:id/repayments/:repaymentId',
    {
      schema: { params: deleteRepaymentParamsSchema, response: deleteRepaymentResponseSchema },
      preHandler: [app.authenticate],
    },
    debtsController.deleteRepayment,
  );
};

export default debtsRoute;

import {
  addTransactionBodySchema,
  addTransactionResponseSchema,
  addTransferBodySchema,
  allTransactionResponseSchema,
  deleteTransactionParamsSchema,
  deleteTransactionResponseSchema,
  updateTransactionBodySchema,
  updateTransactionParamsSchema,
  updateTransactionResponseSchema,
  updateTransferBodySchema,
  updateTransferParamsSchema,
} from '@compta/contracts';
import { buildTransactionsRepository } from './transactions.repository.js';
import { buildTransactionsController } from './transactions.controller.js';
import { buildTransactionsService } from './transactions.service.js';
import { buildLedgerRepository } from '../ledger/ledger.repository.js';
import { buildLedgerService } from '../ledger/ledger.service.js';

import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import type {
  AddTransactionRoute,
  AddTransferRoute,
  AllTransactionsRoute,
  DeleteTransactionRoute,
  UpdateTransactionRoute,
  UpdateTransferRoute,
} from './transactions.controller.js';

const transactionsRoute: FastifyPluginAsyncTypebox = async (app) => {
  const transactionsRepository = buildTransactionsRepository(app.db);
  const ledgerService = buildLedgerService(app.db, buildLedgerRepository(app.db));
  const transactionsService = buildTransactionsService(transactionsRepository, ledgerService);
  const transactionsController = buildTransactionsController(transactionsService);

  app.get<AllTransactionsRoute>(
    '/',
    {
      schema: { response: allTransactionResponseSchema },
      preHandler: [app.authenticate],
    },
    transactionsController.allTransactions,
  );

  app.post<AddTransactionRoute>(
    '/',
    {
      schema: { body: addTransactionBodySchema, response: addTransactionResponseSchema },
      preHandler: [app.authenticate],
    },
    transactionsController.addTransaction,
  );

  app.put<UpdateTransactionRoute>(
    '/:id',
    {
      schema: {
        params: updateTransactionParamsSchema,
        body: updateTransactionBodySchema,
        response: updateTransactionResponseSchema,
      },
      preHandler: [app.authenticate],
    },
    transactionsController.updateTransaction,
  );

  app.post<AddTransferRoute>(
    '/transfers',
    {
      schema: { body: addTransferBodySchema, response: addTransactionResponseSchema },
      preHandler: [app.authenticate],
    },
    transactionsController.addTransfer,
  );

  app.put<UpdateTransferRoute>(
    '/transfers/:id',
    {
      schema: {
        params: updateTransferParamsSchema,
        body: updateTransferBodySchema,
        response: updateTransactionResponseSchema,
      },
      preHandler: [app.authenticate],
    },
    transactionsController.updateTransfer,
  );

  app.delete<DeleteTransactionRoute>(
    '/:id',
    {
      schema: { params: deleteTransactionParamsSchema, response: deleteTransactionResponseSchema },
      preHandler: [app.authenticate],
    },
    transactionsController.deleteTransaction,
  );
};

export default transactionsRoute;

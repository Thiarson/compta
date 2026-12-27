import { buildAccountsService } from './accounts.service.js';
import {
  allAccountsResponseSchema,
  createAccountBodySchema,
  createAccountResponseSchema,
  deleteAccountParamsSchema,
  deleteAccountResponseSchema,
  updateAccountBodySchema,
  updateAccountParamsSchema,
  updateAccountResponseSchema,
} from '@compta/contracts';
import { buildAccountsController } from './accounts.controller.js';
import { buildAccountsRepository } from './accounts.repository.js';
import { buildLedgerRepository } from '../ledger/ledger.repository.js';
import { buildLedgerService } from '../ledger/ledger.service.js';

import type {
  AllAccountsRoute,
  CreateAccountRoute,
  DeleteAccountRoute,
  UpdateAccountRoute,
} from './accounts.controller.js';
import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';

const accountsRoute: FastifyPluginAsyncTypebox = async (app) => {
  const accountsRepository = buildAccountsRepository(app.db);
  const ledgerService = buildLedgerService(app.db, buildLedgerRepository(app.db));
  const accountsService = buildAccountsService(app.db, accountsRepository, ledgerService);
  const accountsController = buildAccountsController(accountsService);

  app.get<AllAccountsRoute>(
    '/',
    {
      schema: { response: allAccountsResponseSchema },
      preHandler: [app.authenticate],
    },
    accountsController.allAccounts,
  );

  app.post<CreateAccountRoute>(
    '/',
    {
      schema: { body: createAccountBodySchema, response: createAccountResponseSchema },
      preHandler: [app.authenticate],
    },
    accountsController.createAccount,
  );

  app.put<UpdateAccountRoute>(
    '/:id',
    {
      schema: {
        params: updateAccountParamsSchema,
        body: updateAccountBodySchema,
        response: updateAccountResponseSchema,
      },
      preHandler: [app.authenticate],
    },
    accountsController.updateAccount,
  );

  app.delete<DeleteAccountRoute>(
    '/:id',
    {
      schema: { params: deleteAccountParamsSchema, response: deleteAccountResponseSchema },
      preHandler: [app.authenticate],
    },
    accountsController.deleteAccount,
  );
};

export default accountsRoute;

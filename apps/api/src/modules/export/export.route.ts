import { buildExportService } from './export.service.js';
import { buildExportController } from './export.controller.js';
import { buildAccountsRepository } from '../accounts/accounts.repository.js';
import { buildTransactionsRepository } from '../transactions/transactions.repository.js';

import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';

const exportRoute: FastifyPluginAsyncTypebox = async (app) => {
  const accountsRepository = buildAccountsRepository(app.db);
  const transactionsRepository = buildTransactionsRepository(app.db);
  const exportService = buildExportService(accountsRepository, transactionsRepository);
  const exportController = buildExportController(exportService);

  app.get(
    '/',
    {
      preHandler: [app.authenticate],
      config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
    },
    exportController.exportWorkbook,
  );
};

export default exportRoute;

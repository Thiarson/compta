import { buildExportService } from './export.service.js';
import { buildExportRepository } from './export.repository.js';
import { buildExportController } from './export.controller.js';

import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';

const exportRoute: FastifyPluginAsyncTypebox = async (app) => {
  const exportRepository = buildExportRepository(app.db);
  const exportService = buildExportService(exportRepository);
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

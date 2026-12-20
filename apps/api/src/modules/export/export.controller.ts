import { getUserId } from '../../utils/get-user-id.js';
import { XLSX_MIME } from '../../utils/workbook.js';

import type { FastifyReply, FastifyRequest } from 'fastify';
import type { buildExportService } from './export.service.js';

type ExportService = ReturnType<typeof buildExportService>;

export function buildExportController(exportService: ExportService) {
  return {
    async exportWorkbook(request: FastifyRequest, reply: FastifyReply) {
      const userId = getUserId(request);
      const file = await exportService.exportWorkbook(userId);
      const today = new Date().toISOString().slice(0, 10);

      return reply
        .header('Content-Type', XLSX_MIME)
        .header('Content-Disposition', `attachment; filename="compta-${today}.xlsx"`)
        .header('Cache-Control', 'no-store')
        .send(file);
    },
  };
}

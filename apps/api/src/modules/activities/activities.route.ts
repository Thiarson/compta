import {
  activityReportQuerySchema,
  activityReportResponseSchema,
  allActivitiesResponseSchema,
  archiveActivityParamsSchema,
  archiveActivityResponseSchema,
  createActivityBodySchema,
  createActivityResponseSchema,
  updateActivityBodySchema,
  updateActivityParamsSchema,
  updateActivityResponseSchema,
} from '@compta/contracts';
import { buildActivitiesController } from './activities.controller.js';
import { buildActivitiesRepository } from './activities.repository.js';
import { buildActivitiesService } from './activities.service.js';

import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import type {
  ActivityReportRoute,
  AllActivitiesRoute,
  ArchiveActivityRoute,
  CreateActivityRoute,
  UpdateActivityRoute,
} from './activities.controller.js';

const activitiesRoute: FastifyPluginAsyncTypebox = async (app) => {
  const activitiesRepository = buildActivitiesRepository(app.db);
  const activitiesService = buildActivitiesService(app.db, activitiesRepository);
  const activitiesController = buildActivitiesController(activitiesService);

  app.get<AllActivitiesRoute>(
    '/',
    {
      schema: { response: allActivitiesResponseSchema },
      preHandler: [app.authenticate],
    },
    activitiesController.allActivities,
  );

  app.post<CreateActivityRoute>(
    '/',
    {
      schema: { body: createActivityBodySchema, response: createActivityResponseSchema },
      preHandler: [app.authenticate],
    },
    activitiesController.createActivity,
  );

  app.put<UpdateActivityRoute>(
    '/:id',
    {
      schema: {
        params: updateActivityParamsSchema,
        body: updateActivityBodySchema,
        response: updateActivityResponseSchema,
      },
      preHandler: [app.authenticate],
    },
    activitiesController.updateActivity,
  );

  app.delete<ArchiveActivityRoute>(
    '/:id',
    {
      schema: { params: archiveActivityParamsSchema, response: archiveActivityResponseSchema },
      preHandler: [app.authenticate],
    },
    activitiesController.archiveActivity,
  );

  app.get<ActivityReportRoute>(
    '/report',
    {
      schema: { querystring: activityReportQuerySchema, response: activityReportResponseSchema },
      preHandler: [app.authenticate],
    },
    activitiesController.activityReport,
  );
};

export default activitiesRoute;

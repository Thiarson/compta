import { getUserId } from '../../utils/get-user-id.js';

import type { FastifyReply, FastifyRequest } from 'fastify';
import type { buildActivitiesService } from './activities.service.js';
import type {
  ActivityReportQuery,
  ActivityReportResponse,
  AllActivitiesResponse,
  ArchiveActivityParams,
  ArchiveActivityResponse,
  CreateActivityBody,
  CreateActivityResponse,
  UpdateActivityBody,
  UpdateActivityParams,
  UpdateActivityResponse,
} from '@compta/contracts';

type ActivitiesService = ReturnType<typeof buildActivitiesService>;

export interface AllActivitiesRoute {
  Reply: AllActivitiesResponse;
}

export interface CreateActivityRoute {
  Body: CreateActivityBody;
  Reply: CreateActivityResponse;
}

export interface UpdateActivityRoute {
  Params: UpdateActivityParams;
  Body: UpdateActivityBody;
  Reply: UpdateActivityResponse;
}

export interface ArchiveActivityRoute {
  Params: ArchiveActivityParams;
  Reply: ArchiveActivityResponse;
}

export interface ActivityReportRoute {
  Querystring: ActivityReportQuery;
  Reply: ActivityReportResponse;
}

export function buildActivitiesController(activitiesService: ActivitiesService) {
  return {
    async allActivities(
      request: FastifyRequest<AllActivitiesRoute>,
      reply: FastifyReply<AllActivitiesRoute>,
    ) {
      const userId = getUserId(request);

      const activities = await activitiesService.getAllUserActivities(userId);

      return reply.send(activities);
    },

    async createActivity(
      request: FastifyRequest<CreateActivityRoute>,
      reply: FastifyReply<CreateActivityRoute>,
    ) {
      const userId = getUserId(request);
      const { name, parentId } = request.body;

      const activity = await activitiesService.createActivity(userId, { name, parentId });

      return reply.code(201).send(activity);
    },

    async updateActivity(
      request: FastifyRequest<UpdateActivityRoute>,
      reply: FastifyReply<UpdateActivityRoute>,
    ) {
      const userId = getUserId(request);

      const activity = await activitiesService.renameActivity(
        userId,
        request.params.id,
        request.body.name,
      );

      return reply.code(200).send(activity);
    },

    async archiveActivity(
      request: FastifyRequest<ArchiveActivityRoute>,
      reply: FastifyReply<ArchiveActivityRoute>,
    ) {
      const userId = getUserId(request);

      await activitiesService.archiveActivity(userId, request.params.id);

      return reply.code(204).send();
    },

    async activityReport(
      request: FastifyRequest<ActivityReportRoute>,
      reply: FastifyReply<ActivityReportRoute>,
    ) {
      const userId = getUserId(request);

      const report = await activitiesService.getReport(userId, request.query.period);

      return reply.send(report);
    },
  };
}

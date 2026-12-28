import { getUserId } from '../../utils/get-user-id.js';

import type { FastifyReply, FastifyRequest } from 'fastify';
import type { buildProjectsService } from './projects.service.js';
import type {
  AllProjectsResponse,
  CreateProjectBody,
  CreateProjectResponse,
  DeleteProjectMoveParams,
  DeleteProjectMoveResponse,
  DeleteProjectParams,
  DeleteProjectResponse,
  FinishProjectBody,
  FinishProjectParams,
  FinishProjectResponse,
  MoveProjectMoneyBody,
  MoveProjectMoneyParams,
  MoveProjectMoneyResponse,
  UpdateProjectBody,
  UpdateProjectParams,
  UpdateProjectResponse,
} from '@compta/contracts';

type ProjectsService = ReturnType<typeof buildProjectsService>;

export interface AllProjectsRoute {
  Reply: AllProjectsResponse;
}

export interface CreateProjectRoute {
  Body: CreateProjectBody;
  Reply: CreateProjectResponse;
}

export interface UpdateProjectRoute {
  Params: UpdateProjectParams;
  Body: UpdateProjectBody;
  Reply: UpdateProjectResponse;
}

export interface DeleteProjectRoute {
  Params: DeleteProjectParams;
  Reply: DeleteProjectResponse;
}

export interface MoveProjectMoneyRoute {
  Params: MoveProjectMoneyParams;
  Body: MoveProjectMoneyBody;
  Reply: MoveProjectMoneyResponse;
}

export interface DeleteProjectMoveRoute {
  Params: DeleteProjectMoveParams;
  Reply: DeleteProjectMoveResponse;
}

export interface FinishProjectRoute {
  Params: FinishProjectParams;
  Body: FinishProjectBody;
  Reply: FinishProjectResponse;
}

export function buildProjectsController(projectsService: ProjectsService) {
  return {
    async allProjects(
      request: FastifyRequest<AllProjectsRoute>,
      reply: FastifyReply<AllProjectsRoute>,
    ) {
      const userId = getUserId(request);

      const projects = await projectsService.getAllUserProjects(userId);

      return reply.send(projects);
    },

    async createProject(
      request: FastifyRequest<CreateProjectRoute>,
      reply: FastifyReply<CreateProjectRoute>,
    ) {
      const userId = getUserId(request);
      const { name, kind, amount, targetDate } = request.body;

      const project = await projectsService.createProject(userId, {
        name,
        kind,
        amount,
        targetDate,
      });

      return reply.code(201).send(project);
    },

    async updateProject(
      request: FastifyRequest<UpdateProjectRoute>,
      reply: FastifyReply<UpdateProjectRoute>,
    ) {
      const userId = getUserId(request);
      const { name, kind, amount, targetDate } = request.body;

      await projectsService.updateProject(userId, request.params.id, {
        name,
        kind,
        amount,
        targetDate,
      });

      return reply.code(204).send();
    },

    async deleteProject(
      request: FastifyRequest<DeleteProjectRoute>,
      reply: FastifyReply<DeleteProjectRoute>,
    ) {
      const userId = getUserId(request);

      await projectsService.deleteProject(userId, request.params.id);

      return reply.code(204).send();
    },

    async moveMoney(
      request: FastifyRequest<MoveProjectMoneyRoute>,
      reply: FastifyReply<MoveProjectMoneyRoute>,
    ) {
      const userId = getUserId(request);

      await projectsService.moveMoney(userId, request.params.id, request.body);

      return reply.code(204).send();
    },

    async deleteMove(
      request: FastifyRequest<DeleteProjectMoveRoute>,
      reply: FastifyReply<DeleteProjectMoveRoute>,
    ) {
      const userId = getUserId(request);
      const { id, moveId } = request.params;

      await projectsService.deleteMove(userId, id, moveId);

      return reply.code(204).send();
    },

    async finishProject(
      request: FastifyRequest<FinishProjectRoute>,
      reply: FastifyReply<FinishProjectRoute>,
    ) {
      const userId = getUserId(request);

      await projectsService.finishProject(userId, request.params.id, request.body);

      return reply.code(204).send();
    },
  };
}

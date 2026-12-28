import {
  allProjectsResponseSchema,
  createProjectBodySchema,
  createProjectResponseSchema,
  deleteProjectMoveParamsSchema,
  deleteProjectMoveResponseSchema,
  deleteProjectParamsSchema,
  deleteProjectResponseSchema,
  finishProjectBodySchema,
  finishProjectParamsSchema,
  finishProjectResponseSchema,
  moveProjectMoneyBodySchema,
  moveProjectMoneyParamsSchema,
  moveProjectMoneyResponseSchema,
  updateProjectBodySchema,
  updateProjectParamsSchema,
  updateProjectResponseSchema,
} from '@compta/contracts';
import { buildLedgerRepository } from '../ledger/ledger.repository.js';
import { buildLedgerService } from '../ledger/ledger.service.js';
import { buildProjectsController } from './projects.controller.js';
import { buildProjectsRepository } from './projects.repository.js';
import { buildProjectsService } from './projects.service.js';

import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import type {
  AllProjectsRoute,
  CreateProjectRoute,
  DeleteProjectMoveRoute,
  DeleteProjectRoute,
  FinishProjectRoute,
  MoveProjectMoneyRoute,
  UpdateProjectRoute,
} from './projects.controller.js';

const projectsRoute: FastifyPluginAsyncTypebox = async (app) => {
  const projectsRepository = buildProjectsRepository(app.db);
  const ledgerService = buildLedgerService(app.db, buildLedgerRepository(app.db));
  const projectsService = buildProjectsService(app.db, projectsRepository, ledgerService);
  const projectsController = buildProjectsController(projectsService);

  app.get<AllProjectsRoute>(
    '/',
    {
      schema: { response: allProjectsResponseSchema },
      preHandler: [app.authenticate],
    },
    projectsController.allProjects,
  );

  app.post<CreateProjectRoute>(
    '/',
    {
      schema: { body: createProjectBodySchema, response: createProjectResponseSchema },
      preHandler: [app.authenticate],
    },
    projectsController.createProject,
  );

  app.put<UpdateProjectRoute>(
    '/:id',
    {
      schema: {
        params: updateProjectParamsSchema,
        body: updateProjectBodySchema,
        response: updateProjectResponseSchema,
      },
      preHandler: [app.authenticate],
    },
    projectsController.updateProject,
  );

  app.delete<DeleteProjectRoute>(
    '/:id',
    {
      schema: { params: deleteProjectParamsSchema, response: deleteProjectResponseSchema },
      preHandler: [app.authenticate],
    },
    projectsController.deleteProject,
  );

  app.post<MoveProjectMoneyRoute>(
    '/:id/moves',
    {
      schema: {
        params: moveProjectMoneyParamsSchema,
        body: moveProjectMoneyBodySchema,
        response: moveProjectMoneyResponseSchema,
      },
      preHandler: [app.authenticate],
    },
    projectsController.moveMoney,
  );

  app.delete<DeleteProjectMoveRoute>(
    '/:id/moves/:moveId',
    {
      schema: {
        params: deleteProjectMoveParamsSchema,
        response: deleteProjectMoveResponseSchema,
      },
      preHandler: [app.authenticate],
    },
    projectsController.deleteMove,
  );

  app.post<FinishProjectRoute>(
    '/:id/finish',
    {
      schema: {
        params: finishProjectParamsSchema,
        body: finishProjectBodySchema,
        response: finishProjectResponseSchema,
      },
      preHandler: [app.authenticate],
    },
    projectsController.finishProject,
  );
};

export default projectsRoute;

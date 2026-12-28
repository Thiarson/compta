import {
  allCategoriesResponseSchema,
  archiveCategoryParamsSchema,
  archiveCategoryResponseSchema,
  createCategoryBodySchema,
  createCategoryResponseSchema,
  updateCategoryBodySchema,
  updateCategoryParamsSchema,
  updateCategoryResponseSchema,
} from '@compta/contracts';
import { buildCategoriesController } from './categories.controller.js';
import { buildCategoriesRepository } from './categories.repository.js';
import { buildCategoriesService } from './categories.service.js';

import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import type {
  AllCategoriesRoute,
  ArchiveCategoryRoute,
  CreateCategoryRoute,
  UpdateCategoryRoute,
} from './categories.controller.js';

const categoriesRoute: FastifyPluginAsyncTypebox = async (app) => {
  const categoriesRepository = buildCategoriesRepository(app.db);
  const categoriesService = buildCategoriesService(categoriesRepository);
  const categoriesController = buildCategoriesController(categoriesService);

  app.get<AllCategoriesRoute>(
    '/',
    {
      schema: { response: allCategoriesResponseSchema },
      preHandler: [app.authenticate],
    },
    categoriesController.allCategories,
  );

  app.post<CreateCategoryRoute>(
    '/',
    {
      schema: { body: createCategoryBodySchema, response: createCategoryResponseSchema },
      preHandler: [app.authenticate],
    },
    categoriesController.createCategory,
  );

  app.put<UpdateCategoryRoute>(
    '/:id',
    {
      schema: {
        params: updateCategoryParamsSchema,
        body: updateCategoryBodySchema,
        response: updateCategoryResponseSchema,
      },
      preHandler: [app.authenticate],
    },
    categoriesController.updateCategory,
  );

  app.delete<ArchiveCategoryRoute>(
    '/:id',
    {
      schema: { params: archiveCategoryParamsSchema, response: archiveCategoryResponseSchema },
      preHandler: [app.authenticate],
    },
    categoriesController.archiveCategory,
  );
};

export default categoriesRoute;

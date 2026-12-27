import { getUserId } from '../../utils/get-user-id.js';

import type { FastifyReply, FastifyRequest } from 'fastify';
import type { buildCategoriesService } from './categories.service.js';
import type {
  AllCategoriesResponse,
  ArchiveCategoryParams,
  ArchiveCategoryResponse,
  CreateCategoryBody,
  CreateCategoryResponse,
  UpdateCategoryBody,
  UpdateCategoryParams,
  UpdateCategoryResponse,
} from '@compta/contracts';

type CategoriesService = ReturnType<typeof buildCategoriesService>;

export interface AllCategoriesRoute {
  Reply: AllCategoriesResponse;
}

export interface CreateCategoryRoute {
  Body: CreateCategoryBody;
  Reply: CreateCategoryResponse;
}

export interface UpdateCategoryRoute {
  Params: UpdateCategoryParams;
  Body: UpdateCategoryBody;
  Reply: UpdateCategoryResponse;
}

export interface ArchiveCategoryRoute {
  Params: ArchiveCategoryParams;
  Reply: ArchiveCategoryResponse;
}

export function buildCategoriesController(categoriesService: CategoriesService) {
  return {
    async allCategories(
      request: FastifyRequest<AllCategoriesRoute>,
      reply: FastifyReply<AllCategoriesRoute>,
    ) {
      const userId = getUserId(request);

      const categories = await categoriesService.getAllUserCategories(userId);

      return reply.send(categories);
    },

    async createCategory(
      request: FastifyRequest<CreateCategoryRoute>,
      reply: FastifyReply<CreateCategoryRoute>,
    ) {
      const userId = getUserId(request);
      const { name, type } = request.body;

      const category = await categoriesService.createCategory(userId, { name, type });

      return reply.code(201).send(category);
    },

    async updateCategory(
      request: FastifyRequest<UpdateCategoryRoute>,
      reply: FastifyReply<UpdateCategoryRoute>,
    ) {
      const userId = getUserId(request);

      const category = await categoriesService.renameCategory(
        userId,
        request.params.id,
        request.body.name,
      );

      return reply.code(200).send(category);
    },

    async archiveCategory(
      request: FastifyRequest<ArchiveCategoryRoute>,
      reply: FastifyReply<ArchiveCategoryRoute>,
    ) {
      const userId = getUserId(request);

      await categoriesService.archiveCategory(userId, request.params.id);

      return reply.code(204).send();
    },
  };
}

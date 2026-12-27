import { NotFoundError } from '../../utils/http-error.js';

import type { CreateCategoryBody } from '@compta/contracts';
import type { buildCategoriesRepository } from './categories.repository.js';

type CategoriesRepository = ReturnType<typeof buildCategoriesRepository>;

export function buildCategoriesService(categoriesRepository: CategoriesRepository) {
  return {
    async getAllUserCategories(userId: string) {
      return await categoriesRepository.getAllByUserId(userId);
    },

    async createCategory(userId: string, data: CreateCategoryBody) {
      return await categoriesRepository.create(userId, data);
    },

    async renameCategory(userId: string, categoryId: string, name: string) {
      const category = await categoriesRepository.rename(categoryId, userId, name);

      if (!category) {
        throw new NotFoundError('Category not found', 'CATEGORY_NOT_FOUND');
      }

      return category;
    },

    async archiveCategory(userId: string, categoryId: string) {
      const archived = await categoriesRepository.archive(categoryId, userId);

      if (!archived) {
        throw new NotFoundError('Category not found', 'CATEGORY_NOT_FOUND');
      }
    },
  };
}

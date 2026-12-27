import { apiFetch } from '@/lib/api-client';

import type {
  AllCategoriesResponse,
  CreateCategoryBody,
  CreateCategoryResponse,
  UpdateCategoryBody,
  UpdateCategoryResponse,
} from '@compta/contracts';

export const categoryApi = {
  allCategories: () => apiFetch<AllCategoriesResponse>('/categories'),

  createNewCategory: (body: CreateCategoryBody) =>
    apiFetch<CreateCategoryResponse>('/categories', { method: 'POST', body }),

  updateCategory: (id: string, body: UpdateCategoryBody) =>
    apiFetch<UpdateCategoryResponse>(`/categories/${id}`, { method: 'PUT', body }),

  archiveCategory: (id: string) => apiFetch<void>(`/categories/${id}`, { method: 'DELETE' }),
};

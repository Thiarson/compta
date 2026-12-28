import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getLocale } from '@/paraglide/runtime';
import { categoryApi } from './category.api';

import type {
  AllCategoriesResponse,
  CreateCategoryBody,
  UpdateCategoryBody,
} from '@compta/contracts';

export type Category = AllCategoriesResponse[number];

export const categoryKeys = {
  categories: () => ['category'] as const,
};

const sortByName = (categories: Category[]) =>
  categories.toSorted((a, b) => a.name.localeCompare(b.name, getLocale()));

const categoryQueryOptions = queryOptions({
  queryKey: categoryKeys.categories(),
  queryFn: categoryApi.allCategories,
  select: sortByName,
});

// Archived categories are included: past transactions keep them.
export function useCategories() {
  return useQuery(categoryQueryOptions);
}

export function useCreateCategory() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: categoryApi.createNewCategory,
    // returned so the mutation stays pending until the list is refetched
    onSuccess: () => queryClient.invalidateQueries({ queryKey: categoryKeys.categories() }),
  });
}

async function createCategories(bodies: CreateCategoryBody[]) {
  for (const body of bodies) await categoryApi.createNewCategory(body);
}

export function useCreateCategories() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createCategories,
    // even after a failure, since the first ones may have been created
    onSettled: () => queryClient.invalidateQueries({ queryKey: categoryKeys.categories() }),
  });
}

export function useUpdateCategory() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: UpdateCategoryBody }) =>
      categoryApi.updateCategory(id, body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: categoryKeys.categories() }),
  });
}

export function useArchiveCategory() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: categoryApi.archiveCategory,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: categoryKeys.categories() }),
  });
}

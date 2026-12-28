import { Type, type Static } from '@sinclair/typebox';
import { idParamsSchema, nameSchema, noContentResponseSchema } from './common.js';
import { transactionTypes } from './transaction.js';

const categorySchema = Type.Object({
  id: Type.String({ format: 'uuid' }),
  name: Type.String(),
  type: Type.Union(transactionTypes.map((type) => Type.Literal(type))),
  isArchived: Type.Boolean(),
});

export const allCategoriesResponseSchema = {
  200: Type.Array(categorySchema),
};

export type AllCategoriesResponse = Static<(typeof allCategoriesResponseSchema)[200]>;

export const createCategoryBodySchema = Type.Object(
  {
    name: nameSchema,
    type: Type.Union(
      transactionTypes.map((type) => Type.Literal(type)),
      { errorMessage: 'Type must be either income or expense' },
    ),
  },
  {
    errorMessage: {
      required: { name: 'Name is required', type: 'Type is required' },
    },
  },
);

export type CreateCategoryBody = Static<typeof createCategoryBodySchema>;

export const createCategoryResponseSchema = {
  201: categorySchema,
};

export type CreateCategoryResponse = Static<(typeof createCategoryResponseSchema)[201]>;

export const updateCategoryParamsSchema = idParamsSchema;

export type UpdateCategoryParams = Static<typeof updateCategoryParamsSchema>;

export const updateCategoryBodySchema = Type.Object(
  { name: nameSchema },
  { errorMessage: { required: { name: 'Name is required' } } },
);

export type UpdateCategoryBody = Static<typeof updateCategoryBodySchema>;

export const updateCategoryResponseSchema = {
  200: categorySchema,
};

export type UpdateCategoryResponse = Static<(typeof updateCategoryResponseSchema)[200]>;

export const archiveCategoryParamsSchema = idParamsSchema;

export type ArchiveCategoryParams = Static<typeof archiveCategoryParamsSchema>;

export const archiveCategoryResponseSchema = {
  204: noContentResponseSchema,
};

export type ArchiveCategoryResponse = Static<(typeof archiveCategoryResponseSchema)[204]>;

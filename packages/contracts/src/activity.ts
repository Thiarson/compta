import { Type, type Static } from '@sinclair/typebox';
import { idParamsSchema, nameSchema, noContentResponseSchema } from './common.js';
import { transactionTypes } from './transaction.js';

const reportedTypes = [...transactionTypes, 'debt'] as const;

const activitySchema = Type.Object({
  id: Type.String({ format: 'uuid' }),
  parentId: Type.Union([Type.String({ format: 'uuid' }), Type.Null()]),
  name: Type.String(),
  isArchived: Type.Boolean(),
});

export const allActivitiesResponseSchema = {
  200: Type.Array(activitySchema),
};

export type AllActivitiesResponse = Static<(typeof allActivitiesResponseSchema)[200]>;

export const createActivityBodySchema = Type.Object(
  {
    name: nameSchema,
    parentId: Type.Union([Type.String({ format: 'uuid' }), Type.Null()], {
      errorMessage: 'Invalid parent id',
    }),
  },
  {
    errorMessage: {
      required: { name: 'Name is required', parentId: 'Parent id is required' },
    },
  },
);

export type CreateActivityBody = Static<typeof createActivityBodySchema>;

export const createActivityResponseSchema = {
  201: activitySchema,
};

export type CreateActivityResponse = Static<(typeof createActivityResponseSchema)[201]>;

export const updateActivityParamsSchema = idParamsSchema;

export type UpdateActivityParams = Static<typeof updateActivityParamsSchema>;

export const updateActivityBodySchema = Type.Object(
  { name: nameSchema },
  { errorMessage: { required: { name: 'Name is required' } } },
);

export type UpdateActivityBody = Static<typeof updateActivityBodySchema>;

export const updateActivityResponseSchema = {
  200: activitySchema,
};

export type UpdateActivityResponse = Static<(typeof updateActivityResponseSchema)[200]>;

export const archiveActivityParamsSchema = idParamsSchema;

export type ArchiveActivityParams = Static<typeof archiveActivityParamsSchema>;

export const archiveActivityResponseSchema = {
  204: noContentResponseSchema,
};

export type ArchiveActivityResponse = Static<(typeof archiveActivityResponseSchema)[204]>;

// A year or a month. Without it, the report covers everything.
export const activityReportQuerySchema = Type.Object({
  period: Type.Optional(
    Type.String({
      pattern: '^[1-9]\\d{3}(-(0[1-9]|1[0-2]))?$',
      errorMessage: 'Period must look like 2026 or 2026-01',
    }),
  ),
});

export type ActivityReportQuery = Static<typeof activityReportQuerySchema>;

// One total per activity and category, and one for its debts: what they brought in, or took out when
// negative. A parent's totals include its children's.
export const activityReportResponseSchema = {
  200: Type.Array(
    Type.Object({
      activityId: Type.String({ format: 'uuid' }),
      categoryId: Type.Union([Type.String({ format: 'uuid' }), Type.Null()]), // null: uncategorized
      type: Type.Union(reportedTypes.map((type) => Type.Literal(type))),
      amount: Type.Number(),
    }),
  ),
};

export type ActivityReportResponse = Static<(typeof activityReportResponseSchema)[200]>;

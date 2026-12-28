import { Type, type Static } from '@sinclair/typebox';
import {
  amountSchema,
  idParamsSchema,
  idSchema,
  nameSchema,
  noContentResponseSchema,
} from './common.js';

export const projectKinds = ['target', 'monthly'] as const;

export type ProjectKind = (typeof projectKinds)[number];

export const projectMoveTypes = ['add', 'withdraw'] as const;

export type ProjectMoveType = (typeof projectMoveTypes)[number];

const projectSchema = Type.Object({
  id: Type.String({ format: 'uuid' }),
  name: Type.String(),
  kind: Type.Union(projectKinds.map((kind) => Type.Literal(kind))),
  amount: Type.Number(), // to reach in total, or to set aside every month
  targetDate: Type.Union([Type.String({ format: 'date' }), Type.Null()]),
  finishedOn: Type.Union([Type.String({ format: 'date' }), Type.Null()]),
  moves: Type.Array(
    Type.Object({
      id: Type.String({ format: 'uuid' }),
      amount: Type.Number(), // negative when taken back
      date: Type.String({ format: 'date' }),
    }),
  ),
});

export const allProjectsResponseSchema = {
  200: Type.Array(projectSchema),
};

export type AllProjectsResponse = Static<(typeof allProjectsResponseSchema)[200]>;

export const createProjectBodySchema = Type.Object(
  {
    name: nameSchema,
    kind: Type.Union(
      projectKinds.map((kind) => Type.Literal(kind)),
      { errorMessage: 'Kind must be either target or monthly' },
    ),
    amount: amountSchema,
    // only for a target
    targetDate: Type.Union([Type.String({ format: 'date', pattern: '^2' }), Type.Null()], {
      errorMessage: 'Invalid target date',
    }),
  },
  {
    errorMessage: {
      required: {
        name: 'Name is required',
        kind: 'Kind is required',
        amount: 'Amount is required',
        targetDate: 'Target date is required',
      },
    },
  },
);

export type CreateProjectBody = Static<typeof createProjectBodySchema>;

export const createProjectResponseSchema = {
  201: projectSchema,
};

export type CreateProjectResponse = Static<(typeof createProjectResponseSchema)[201]>;

export const updateProjectParamsSchema = idParamsSchema;

export type UpdateProjectParams = Static<typeof updateProjectParamsSchema>;

export const updateProjectBodySchema = createProjectBodySchema;

export type UpdateProjectBody = Static<typeof updateProjectBodySchema>;

export const updateProjectResponseSchema = {
  204: noContentResponseSchema,
};

export type UpdateProjectResponse = Static<(typeof updateProjectResponseSchema)[204]>;

export const deleteProjectParamsSchema = idParamsSchema;

export type DeleteProjectParams = Static<typeof deleteProjectParamsSchema>;

export const deleteProjectResponseSchema = {
  204: noContentResponseSchema,
};

export type DeleteProjectResponse = Static<(typeof deleteProjectResponseSchema)[204]>;

export const moveProjectMoneyParamsSchema = idParamsSchema;

export type MoveProjectMoneyParams = Static<typeof moveProjectMoneyParamsSchema>;

export const moveProjectMoneyBodySchema = Type.Object(
  {
    type: Type.Union(
      projectMoveTypes.map((type) => Type.Literal(type)),
      { errorMessage: 'Type must be either add or withdraw' },
    ),
    amount: amountSchema,
    date: Type.String({ format: 'date', errorMessage: { format: 'Invalid date' } }),
  },
  {
    errorMessage: {
      required: {
        type: 'Type is required',
        amount: 'Amount is required',
        date: 'Date is required',
      },
    },
  },
);

export type MoveProjectMoneyBody = Static<typeof moveProjectMoneyBodySchema>;

export const moveProjectMoneyResponseSchema = {
  204: noContentResponseSchema,
};

export type MoveProjectMoneyResponse = Static<(typeof moveProjectMoneyResponseSchema)[204]>;

export const deleteProjectMoveParamsSchema = Type.Object({ id: idSchema, moveId: idSchema });

export type DeleteProjectMoveParams = Static<typeof deleteProjectMoveParamsSchema>;

export const deleteProjectMoveResponseSchema = {
  204: noContentResponseSchema,
};

export type DeleteProjectMoveResponse = Static<(typeof deleteProjectMoveResponseSchema)[204]>;

export const finishProjectParamsSchema = idParamsSchema;

export type FinishProjectParams = Static<typeof finishProjectParamsSchema>;

export const finishProjectBodySchema = Type.Object(
  {
    date: Type.String({ format: 'date', errorMessage: { format: 'Invalid date' } }),
    // the expense to record; null when it already is, or when nothing was bought
    purchase: Type.Union([
      Type.Object({
        accountId: idSchema,
        categoryId: Type.Union([idSchema, Type.Null()]),
        amount: amountSchema,
      }),
      Type.Null(),
    ]),
  },
  { errorMessage: { required: { date: 'Date is required', purchase: 'Purchase is required' } } },
);

export type FinishProjectBody = Static<typeof finishProjectBodySchema>;

export const finishProjectResponseSchema = {
  204: noContentResponseSchema,
};

export type FinishProjectResponse = Static<(typeof finishProjectResponseSchema)[204]>;

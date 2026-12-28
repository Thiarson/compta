import { Type, type Static } from '@sinclair/typebox';
import { idParamsSchema, noContentResponseSchema } from './common.js';

export const transactionTypes = ['income', 'expense'] as const;

export type TransactionType = (typeof transactionTypes)[number];

export const transactionSchema = Type.Object({
  id: Type.String({ format: 'uuid' }),
  accountId: Type.String({ format: 'uuid' }),
  categoryId: Type.Union([Type.String({ format: 'uuid' }), Type.Null()]), // null: uncategorized
  activityId: Type.Union([Type.String({ format: 'uuid' }), Type.Null()]),
  type: Type.Union(transactionTypes.map((type) => Type.Literal(type))),
  amount: Type.Number(),
  description: Type.Union([Type.String(), Type.Null()]),
  date: Type.String({ format: 'date' }),
  createdAt: Type.String({ format: 'date-time' }),
});

export const addTransactionBodySchema = Type.Object(
  {
    accountId: Type.String({ format: 'uuid', errorMessage: { format: 'Invalid account id' } }),
    categoryId: Type.Union([Type.String({ format: 'uuid' }), Type.Null()], {
      errorMessage: 'Invalid category id',
    }),
    activityId: Type.Union([Type.String({ format: 'uuid' }), Type.Null()], {
      errorMessage: 'Invalid activity id',
    }),
    type: Type.Union(
      transactionTypes.map((type) => Type.Literal(type)),
      { errorMessage: 'Type must be either income or expense' },
    ),
    amount: Type.Integer({
      exclusiveMinimum: 0,
      maximum: 2_147_483_647,
      errorMessage: {
        type: 'Amount must be a whole number',
        exclusiveMinimum: 'Amount must be positive',
        maximum: 'Amount is too large',
      },
    }),
    description: Type.String({
      minLength: 2,
      maxLength: 200,
      errorMessage: { minLength: 'Description must be at least 2 characters' },
    }),
    date: Type.String({
      format: 'date',
      errorMessage: { format: 'Invalid date' },
    }),
  },
  {
    errorMessage: {
      required: {
        accountId: 'Account id is required',
        categoryId: 'Category id is required',
        activityId: 'Activity id is required',
        type: 'Type is required',
        amount: 'Amount is required',
        description: 'Description is required',
        date: 'Date is required',
      },
    },
  },
);

export type AddTransactionBody = Static<typeof addTransactionBodySchema>;

export const addTransactionResponseSchema = {
  201: transactionSchema,
};

export type AddTransactionResponse = Static<(typeof addTransactionResponseSchema)[201]>;

export const updateTransactionParamsSchema = idParamsSchema;

export type UpdateTransactionParams = Static<typeof updateTransactionParamsSchema>;

export const updateTransactionBodySchema = addTransactionBodySchema;

export type UpdateTransactionBody = Static<typeof updateTransactionBodySchema>;

export const updateTransactionResponseSchema = {
  200: transactionSchema,
};

export type UpdateTransactionResponse = Static<(typeof updateTransactionResponseSchema)[200]>;

export const allTransactionResponseSchema = {
  200: Type.Array(transactionSchema),
};

export type AllTransactionResponse = Static<(typeof allTransactionResponseSchema)[200]>;

export const deleteTransactionParamsSchema = idParamsSchema;

export type DeleteTransactionParams = Static<typeof deleteTransactionParamsSchema>;

export const deleteTransactionResponseSchema = {
  204: noContentResponseSchema,
};

export type DeleteTransactionResponse = Static<(typeof deleteTransactionResponseSchema)[204]>;

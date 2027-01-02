import { Type, type Static } from '@sinclair/typebox';
import { amountSchema, idParamsSchema, noContentResponseSchema } from './common.js';

export const transactionTypes = ['income', 'expense'] as const;

export type TransactionType = (typeof transactionTypes)[number];

const listedTypes = [...transactionTypes, 'opening', 'transfer', 'debt'] as const;

export const MAX_LINES = 20;

const transactionLineSchema = Type.Object({
  categoryId: Type.Union([Type.String({ format: 'uuid' }), Type.Null()]), // null: uncategorized
  amount: Type.Number(),
  description: Type.Union([Type.String(), Type.Null()]),
});

const transactionSchema = Type.Object({
  id: Type.String({ format: 'uuid' }),
  accountId: Type.String({ format: 'uuid' }),
  toAccountId: Type.Optional(Type.String({ format: 'uuid' })), // transfers only
  isTransferFee: Type.Optional(Type.Boolean()),
  debtId: Type.Optional(Type.String({ format: 'uuid' })), // a debt, or the interest paid on it
  activityId: Type.Union([Type.String({ format: 'uuid' }), Type.Null()]),
  type: Type.Union(listedTypes.map((type) => Type.Literal(type))),
  lines: Type.Array(transactionLineSchema), // for a transfer, its fees, also listed as an expense
  amount: Type.Number(), // only negative for a debt that takes money out, or an overdrawn opening balance
  description: Type.Union([Type.String(), Type.Null()]),
  date: Type.String({ format: 'date' }),
  createdAt: Type.String({ format: 'date-time' }),
});

const descriptionSchema = Type.String({
  minLength: 2,
  maxLength: 200,
  errorMessage: { minLength: 'Description must be at least 2 characters' },
});

const dateSchema = Type.String({ format: 'date', errorMessage: { format: 'Invalid date' } });

const addTransactionLineSchema = Type.Object(
  {
    categoryId: Type.Union([Type.String({ format: 'uuid' }), Type.Null()], {
      errorMessage: 'Invalid category id',
    }),
    amount: amountSchema,
    description: Type.Union([descriptionSchema, Type.Null()]),
  },
  {
    errorMessage: {
      required: {
        categoryId: 'Category id is required',
        amount: 'Amount is required',
        description: 'Description is required',
      },
    },
  },
);

export type TransactionLine = Static<typeof addTransactionLineSchema>;

export const addTransactionBodySchema = Type.Object(
  {
    accountId: Type.String({ format: 'uuid', errorMessage: { format: 'Invalid account id' } }),
    activityId: Type.Union([Type.String({ format: 'uuid' }), Type.Null()], {
      errorMessage: 'Invalid activity id',
    }),
    type: Type.Union(
      transactionTypes.map((type) => Type.Literal(type)),
      { errorMessage: 'Type must be either income or expense' },
    ),
    lines: Type.Array(addTransactionLineSchema, {
      minItems: 1,
      maxItems: MAX_LINES,
      errorMessage: {
        minItems: 'At least one line is required',
        maxItems: 'Too many lines',
      },
    }),
    description: descriptionSchema,
    date: dateSchema,
  },
  {
    errorMessage: {
      required: {
        accountId: 'Account id is required',
        activityId: 'Activity id is required',
        type: 'Type is required',
        lines: 'Lines are required',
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

export const addTransferBodySchema = Type.Object(
  {
    accountId: Type.String({ format: 'uuid', errorMessage: { format: 'Invalid account id' } }),
    toAccountId: Type.String({
      format: 'uuid',
      errorMessage: { format: 'Invalid destination account id' },
    }),
    amount: amountSchema, // what arrives: the fees are taken on top
    lines: Type.Array(addTransactionLineSchema, {
      maxItems: MAX_LINES,
      errorMessage: { maxItems: 'Too many lines' },
    }),
    description: descriptionSchema,
    date: dateSchema,
  },
  {
    errorMessage: {
      required: {
        accountId: 'Account id is required',
        toAccountId: 'Destination account id is required',
        amount: 'Amount is required',
        lines: 'Lines are required',
        description: 'Description is required',
        date: 'Date is required',
      },
    },
  },
);

export type AddTransferBody = Static<typeof addTransferBodySchema>;

export const updateTransferParamsSchema = idParamsSchema;

export type UpdateTransferParams = Static<typeof updateTransferParamsSchema>;

export const updateTransferBodySchema = addTransferBodySchema;

export type UpdateTransferBody = Static<typeof updateTransferBodySchema>;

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

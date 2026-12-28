import { Type, type Static } from '@sinclair/typebox';
import { amountSchema, idSchema, noContentResponseSchema } from './common.js';

const monthSchema = Type.String({
  pattern: '^[1-9]\\d{3}-(0[1-9]|1[0-2])$',
  errorMessage: 'Month must look like 2026-01',
});

const monthQuerySchema = Type.Object(
  { month: monthSchema },
  { errorMessage: { required: { month: 'Month is required' } } },
);

const categoryAmountsSchema = Type.Array(
  Type.Object({ categoryId: Type.String({ format: 'uuid' }), amount: Type.Number() }),
);

export const budgetQuerySchema = monthQuerySchema;

export type BudgetQuery = Static<typeof budgetQuerySchema>;

export const budgetResponseSchema = {
  200: Type.Object({
    plan: Type.Union([
      Type.Object({
        month: Type.String(), // when it was made: earlier than the month asked for if reused
        income: Type.Number(),
        amounts: categoryAmountsSchema,
      }),
      Type.Null(),
    ]),
  }),
};

export type BudgetResponse = Static<(typeof budgetResponseSchema)[200]>;

export const saveBudgetParamsSchema = Type.Object({ month: monthSchema });

export type SaveBudgetParams = Static<typeof saveBudgetParamsSchema>;

export const saveBudgetBodySchema = Type.Object(
  {
    income: amountSchema,
    amounts: Type.Array(
      Type.Object(
        { categoryId: idSchema, amount: amountSchema },
        {
          errorMessage: {
            required: { categoryId: 'Category id is required', amount: 'Amount is required' },
          },
        },
      ),
    ),
  },
  { errorMessage: { required: { income: 'Income is required', amounts: 'Amounts are required' } } },
);

export type SaveBudgetBody = Static<typeof saveBudgetBodySchema>;

export const saveBudgetResponseSchema = {
  204: noContentResponseSchema,
};

export type SaveBudgetResponse = Static<(typeof saveBudgetResponseSchema)[204]>;

export const budgetSuggestionsQuerySchema = monthQuerySchema;

export type BudgetSuggestionsQuery = Static<typeof budgetSuggestionsQuerySchema>;

// From the 3 months before the one asked for: the lowest income, and the average of each category.
export const budgetSuggestionsResponseSchema = {
  200: Type.Object({
    income: Type.Union([Type.Number(), Type.Null()]),
    amounts: categoryAmountsSchema,
  }),
};

export type BudgetSuggestionsResponse = Static<(typeof budgetSuggestionsResponseSchema)[200]>;

export const monthExpensesQuerySchema = monthQuerySchema;

export type MonthExpensesQuery = Static<typeof monthExpensesQuerySchema>;

// Unlike the transactions, includes what someone else paid for the user and what a deleted account
// spent.
export const monthExpensesResponseSchema = {
  200: Type.Array(
    Type.Object({
      id: Type.String({ format: 'uuid' }),
      categoryId: Type.Union([Type.String({ format: 'uuid' }), Type.Null()]), // null: uncategorized
      description: Type.Union([Type.String(), Type.Null()]),
      amount: Type.Number(),
      date: Type.String({ format: 'date' }),
    }),
  ),
};

export type MonthExpensesResponse = Static<(typeof monthExpensesResponseSchema)[200]>;

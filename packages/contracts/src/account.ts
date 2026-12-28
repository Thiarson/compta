import { Type, type Static } from '@sinclair/typebox';
import { MAX_AMOUNT, idParamsSchema, nameSchema, noContentResponseSchema } from './common.js';

// Negative when the account was overdrawn. An account without one has null, never 0.
const openingBalanceSchema = Type.Union(
  [
    Type.Object({
      amount: Type.Integer({ minimum: -MAX_AMOUNT, maximum: MAX_AMOUNT, not: { const: 0 } }),
      date: Type.String({ format: 'date' }),
    }),
    Type.Null(),
  ],
  { errorMessage: 'Invalid opening balance' },
);

export type OpeningBalance = Static<typeof openingBalanceSchema>;

const accountSchema = Type.Object({
  id: Type.String({ format: 'uuid' }),
  name: Type.String(),
  openingBalance: Type.Union([
    Type.Object({ amount: Type.Number(), date: Type.String({ format: 'date' }) }),
    Type.Null(),
  ]),
});

export const allAccountsResponseSchema = {
  200: Type.Array(accountSchema),
};

export type AllAccountsResponse = Static<(typeof allAccountsResponseSchema)[200]>;

export const createAccountBodySchema = Type.Object(
  {
    name: nameSchema,
    openingBalance: openingBalanceSchema,
  },
  {
    errorMessage: {
      required: {
        name: 'Name is required',
        openingBalance: 'Opening balance is required',
      },
    },
  },
);

export type CreateAccountBody = Static<typeof createAccountBodySchema>;

export const createAccountResponseSchema = {
  201: accountSchema,
};

export type CreateAccountResponse = Static<(typeof createAccountResponseSchema)[201]>;

export const updateAccountParamsSchema = idParamsSchema;

export type UpdateAccountParams = Static<typeof updateAccountParamsSchema>;

export const updateAccountBodySchema = createAccountBodySchema;

export type UpdateAccountBody = Static<typeof updateAccountBodySchema>;

export const updateAccountResponseSchema = {
  200: accountSchema,
};

export type UpdateAccountResponse = Static<(typeof updateAccountResponseSchema)[200]>;

export const deleteAccountParamsSchema = idParamsSchema;

export type DeleteAccountParams = Static<typeof deleteAccountParamsSchema>;

export const deleteAccountResponseSchema = {
  204: noContentResponseSchema,
};

export type DeleteAccountResponse = Static<(typeof deleteAccountResponseSchema)[204]>;

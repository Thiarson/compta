import { Type, type Static } from '@sinclair/typebox';
import { idParamsSchema, nameSchema, noContentResponseSchema } from './common.js';

const accountSchema = Type.Object({
  id: Type.String({ format: 'uuid' }),
  name: Type.String(),
});

export const allAccountsResponseSchema = {
  200: Type.Array(accountSchema),
};

export type AllAccountsResponse = Static<(typeof allAccountsResponseSchema)[200]>;

export const createAccountBodySchema = Type.Object(
  {
    name: nameSchema,
  },
  {
    errorMessage: {
      required: { name: 'Name is required' },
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

import { Null, Type, type Static } from '@sinclair/typebox';

export const idSchema = Type.String({ format: 'uuid', errorMessage: { format: 'Invalid id' } });

export const idParamsSchema = Type.Object({ id: idSchema });

export type IdParams = Static<typeof idParamsSchema>;

export const nameSchema = Type.String({
  minLength: 2,
  maxLength: 50,
  pattern: '\\S', // at least one non-whitespace character
  errorMessage: {
    minLength: 'Name must be at least 2 characters',
    pattern: 'Name cannot be blank',
  },
});

export const MAX_AMOUNT = 2_147_483_647;

export const amountSchema = Type.Integer({
  exclusiveMinimum: 0,
  maximum: MAX_AMOUNT,
  errorMessage: {
    type: 'Amount must be a whole number',
    exclusiveMinimum: 'Amount must be positive',
    maximum: 'Amount is too large',
  },
});

export const noContentResponseSchema = Null();

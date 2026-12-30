import { Type, type Static, type TProperties } from '@sinclair/typebox';
import {
  amountSchema,
  idParamsSchema,
  idSchema,
  nameSchema,
  noContentResponseSchema,
} from './common.js';

export const debtKinds = ['lent', 'borrowed', 'paid_for_me'] as const;

export type DebtKind = (typeof debtKinds)[number];

const loanKinds = ['lent', 'borrowed'] as const satisfies DebtKind[];

const debtSchema = Type.Object({
  id: Type.String({ format: 'uuid' }),
  kind: Type.Union(debtKinds.map((kind) => Type.Literal(kind))),
  name: Type.String(),
  amount: Type.Number(),
  date: Type.String({ format: 'date' }),
  accountId: Type.Union([Type.String({ format: 'uuid' }), Type.Null()]), // null: no account changed
  activityId: Type.Union([Type.String({ format: 'uuid' }), Type.Null()]),
  dueDate: Type.Union([Type.String({ format: 'date' }), Type.Null()]),
  note: Type.Union([Type.String(), Type.Null()]),
  repayments: Type.Array(
    Type.Object({
      id: Type.String({ format: 'uuid' }),
      accountId: Type.String({ format: 'uuid' }),
      amount: Type.Number(), // without the interest
      interest: Type.Number(),
      date: Type.String({ format: 'date' }),
    }),
  ),
});

export const allDebtsResponseSchema = {
  200: Type.Array(debtSchema),
};

export type AllDebtsResponse = Static<(typeof allDebtsResponseSchema)[200]>;

const detailsProperties = {
  name: nameSchema,
  dueDate: Type.Union([Type.String({ format: 'date', pattern: '^2' }), Type.Null()], {
    errorMessage: 'Invalid due date',
  }),
  note: Type.Union([Type.String({ minLength: 1, maxLength: 200 }), Type.Null()], {
    errorMessage: 'Invalid note',
  }),
};

const detailsRequired = {
  name: 'Name is required',
  dueDate: 'Due date is required',
  note: 'Note is required',
};

const entryProperties = {
  amount: amountSchema,
  date: Type.String({ format: 'date', errorMessage: { format: 'Invalid date' } }),
  activityId: Type.Union([Type.String({ format: 'uuid' }), Type.Null()], {
    errorMessage: 'Invalid activity id',
  }),
};

const entryRequired = {
  amount: 'Amount is required',
  date: 'Date is required',
  activityId: 'Activity id is required',
};

const accountIdSchema = Type.String({
  format: 'uuid',
  errorMessage: { format: 'Invalid account id' },
});

const categoryIdSchema = Type.Union([Type.String({ format: 'uuid' }), Type.Null()], {
  errorMessage: 'Invalid category id',
});

function bodySchema<Properties extends TProperties>(
  properties: Properties,
  required: Record<keyof Properties, string>,
) {
  return Type.Object(properties, { errorMessage: { required } });
}

export const createLoanBodySchema = bodySchema(
  {
    ...detailsProperties,
    ...entryProperties,
    kind: Type.Union(
      loanKinds.map((kind) => Type.Literal(kind)),
      { errorMessage: 'Kind must be either lent or borrowed' },
    ),
    // null: the debt is older than the records, so no account changes
    accountId: Type.Union([Type.String({ format: 'uuid' }), Type.Null()], {
      errorMessage: 'Invalid account id',
    }),
  },
  {
    ...detailsRequired,
    ...entryRequired,
    kind: 'Kind is required',
    accountId: 'Account id is required',
  },
);

export type CreateLoanBody = Static<typeof createLoanBodySchema>;

export const createPaidForMeBodySchema = bodySchema(
  { ...detailsProperties, ...entryProperties, categoryId: categoryIdSchema },
  { ...detailsRequired, ...entryRequired, categoryId: 'Category id is required' },
);

export type CreatePaidForMeBody = Static<typeof createPaidForMeBodySchema>;

export const createDebtResponseSchema = {
  201: debtSchema,
};

export type CreateDebtResponse = Static<(typeof createDebtResponseSchema)[201]>;

export const updateDebtParamsSchema = idParamsSchema;

export type UpdateDebtParams = Static<typeof updateDebtParamsSchema>;

export const updateDebtBodySchema = bodySchema(
  { ...detailsProperties, amount: amountSchema, date: entryProperties.date },
  { ...detailsRequired, amount: 'Amount is required', date: 'Date is required' },
);

export type UpdateDebtBody = Static<typeof updateDebtBodySchema>;

export const updateDebtResponseSchema = {
  204: noContentResponseSchema,
};

export type UpdateDebtResponse = Static<(typeof updateDebtResponseSchema)[204]>;

export const deleteDebtParamsSchema = idParamsSchema;

export type DeleteDebtParams = Static<typeof deleteDebtParamsSchema>;

export const deleteDebtResponseSchema = {
  204: noContentResponseSchema,
};

export type DeleteDebtResponse = Static<(typeof deleteDebtResponseSchema)[204]>;

export const repayDebtParamsSchema = idParamsSchema;

export type RepayDebtParams = Static<typeof repayDebtParamsSchema>;

export const repayDebtBodySchema = bodySchema(
  {
    ...entryProperties, // the amount includes the interest
    accountId: accountIdSchema,
    interest: Type.Integer({ minimum: 0, errorMessage: 'Invalid interest' }),
    categoryId: categoryIdSchema, // of the interest
  },
  {
    ...entryRequired,
    accountId: 'Account id is required',
    interest: 'Interest is required',
    categoryId: 'Category id is required',
  },
);

export type RepayDebtBody = Static<typeof repayDebtBodySchema>;

export const repayDebtResponseSchema = {
  204: noContentResponseSchema,
};

export type RepayDebtResponse = Static<(typeof repayDebtResponseSchema)[204]>;

export const deleteRepaymentParamsSchema = Type.Object({
  id: idSchema,
  repaymentId: idSchema,
});

export type DeleteRepaymentParams = Static<typeof deleteRepaymentParamsSchema>;

export const deleteRepaymentResponseSchema = {
  204: noContentResponseSchema,
};

export type DeleteRepaymentResponse = Static<(typeof deleteRepaymentResponseSchema)[204]>;

import { Type, type Static } from '@sinclair/typebox';
import { amountSchema, idParamsSchema, nameSchema, noContentResponseSchema } from './common.js';

export const repeats = ['once', 'monthly', 'quarterly', 'yearly'] as const;

export type Repeat = (typeof repeats)[number];

const monthsBetween = { monthly: 1, quarterly: 3, yearly: 12 };

/** `dueDay` is the day first chosen: a payment due on the 31st goes back to it after February. */
export function nextDueDate({
  repeat,
  dueDate,
  dueDay,
}: {
  repeat: Repeat;
  dueDate: string;
  dueDay: number;
}) {
  if (repeat === 'once') return null;

  const [year, month] = dueDate.split('-').map(Number);
  const nextMonth = month - 1 + monthsBetween[repeat];
  const lastDay = new Date(Date.UTC(year, nextMonth + 1, 0)).getUTCDate();

  return new Date(Date.UTC(year, nextMonth, Math.min(dueDay, lastDay))).toISOString().slice(0, 10);
}

const scheduledPaymentSchema = Type.Object({
  id: Type.String({ format: 'uuid' }),
  name: Type.String(),
  amount: Type.Number(),
  isApproximate: Type.Boolean(),
  repeat: Type.Union(repeats.map((repeat) => Type.Literal(repeat))),
  dueDate: Type.String({ format: 'date' }),
  dueDay: Type.Integer(),
  categoryId: Type.Union([Type.String({ format: 'uuid' }), Type.Null()]), // null: uncategorized
  activityId: Type.Union([Type.String({ format: 'uuid' }), Type.Null()]),
});

export const allScheduledPaymentsResponseSchema = {
  200: Type.Array(scheduledPaymentSchema),
};

export type AllScheduledPaymentsResponse = Static<(typeof allScheduledPaymentsResponseSchema)[200]>;

export const createScheduledPaymentBodySchema = Type.Object(
  {
    name: nameSchema,
    amount: amountSchema,
    isApproximate: Type.Boolean({ errorMessage: 'Approximate must be true or false' }),
    repeat: Type.Union(
      repeats.map((repeat) => Type.Literal(repeat)),
      { errorMessage: 'Repeat must be once, monthly, quarterly or yearly' },
    ),
    dueDate: Type.String({
      format: 'date',
      pattern: '^2', // a mistyped year such as 0026 would be centuries late
      errorMessage: { format: 'Invalid date', pattern: 'Due date must be after 1999' },
    }),
    categoryId: Type.Union([Type.String({ format: 'uuid' }), Type.Null()], {
      errorMessage: 'Invalid category id',
    }),
    activityId: Type.Union([Type.String({ format: 'uuid' }), Type.Null()], {
      errorMessage: 'Invalid activity id',
    }),
  },
  {
    errorMessage: {
      required: {
        name: 'Name is required',
        amount: 'Amount is required',
        isApproximate: 'Approximate is required',
        repeat: 'Repeat is required',
        dueDate: 'Due date is required',
        categoryId: 'Category id is required',
        activityId: 'Activity id is required',
      },
    },
  },
);

export type CreateScheduledPaymentBody = Static<typeof createScheduledPaymentBodySchema>;

export const createScheduledPaymentResponseSchema = {
  201: scheduledPaymentSchema,
};

export type CreateScheduledPaymentResponse = Static<
  (typeof createScheduledPaymentResponseSchema)[201]
>;

export const updateScheduledPaymentParamsSchema = idParamsSchema;

export type UpdateScheduledPaymentParams = Static<typeof updateScheduledPaymentParamsSchema>;

export const updateScheduledPaymentBodySchema = createScheduledPaymentBodySchema;

export type UpdateScheduledPaymentBody = Static<typeof updateScheduledPaymentBodySchema>;

export const updateScheduledPaymentResponseSchema = {
  200: scheduledPaymentSchema,
};

export type UpdateScheduledPaymentResponse = Static<
  (typeof updateScheduledPaymentResponseSchema)[200]
>;

export const deleteScheduledPaymentParamsSchema = idParamsSchema;

export type DeleteScheduledPaymentParams = Static<typeof deleteScheduledPaymentParamsSchema>;

export const deleteScheduledPaymentResponseSchema = {
  204: noContentResponseSchema,
};

export type DeleteScheduledPaymentResponse = Static<
  (typeof deleteScheduledPaymentResponseSchema)[204]
>;

export const payScheduledPaymentParamsSchema = idParamsSchema;

export type PayScheduledPaymentParams = Static<typeof payScheduledPaymentParamsSchema>;

export const payScheduledPaymentBodySchema = Type.Object(
  {
    accountId: Type.String({ format: 'uuid', errorMessage: { format: 'Invalid account id' } }),
    amount: amountSchema,
    date: Type.String({ format: 'date', errorMessage: { format: 'Invalid date' } }),
    // the due date being paid, so that the same one is never paid twice
    dueDate: Type.String({ format: 'date', errorMessage: { format: 'Invalid due date' } }),
  },
  {
    errorMessage: {
      required: {
        accountId: 'Account id is required',
        amount: 'Amount is required',
        date: 'Date is required',
        dueDate: 'Due date is required',
      },
    },
  },
);

export type PayScheduledPaymentBody = Static<typeof payScheduledPaymentBodySchema>;

export const payScheduledPaymentResponseSchema = {
  204: noContentResponseSchema,
};

export type PayScheduledPaymentResponse = Static<(typeof payScheduledPaymentResponseSchema)[204]>;

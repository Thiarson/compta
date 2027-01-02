import { eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { scheduledPayments, users } from '@compta/db';
import { setupTestApp } from '../helpers/app.js';
import { API, call } from '../helpers/api.js';
import { registerUser } from '../helpers/auth.js';
import {
  buildScheduledPaymentPayload,
  createActivity,
  createCategory,
  createScheduledPayment,
  listAccounts,
} from '../helpers/data.js';
import { failWritesTo } from '../helpers/db.js';

import type {
  AllScheduledPaymentsResponse,
  AllTransactionResponse,
  PayScheduledPaymentBody,
} from '@compta/contracts';

const NON_EXISTENT_ID = '00000000-0000-4000-8000-000000000000';

describe('scheduled payments', () => {
  const ctx = setupTestApp();

  type Headers = Record<string, string>;
  type Payment = AllScheduledPaymentsResponse[number];

  const url = `${API}/scheduled-payments`;
  const list = async (headers: Headers) =>
    (await call(ctx.app, { method: 'GET', url, headers })).json() as Payment[];
  const listTransactions = async (headers: Headers) =>
    (
      await call(ctx.app, { method: 'GET', url: `${API}/transactions`, headers })
    ).json() as AllTransactionResponse;
  const create = (headers: Headers, payload: object) =>
    call(ctx.app, { method: 'POST', url, headers, payload });
  const update = (headers: Headers, id: string, payload: object) =>
    call(ctx.app, { method: 'PUT', url: `${url}/${id}`, headers, payload });
  const remove = (headers: Headers, id: string) =>
    call(ctx.app, { method: 'DELETE', url: `${url}/${id}`, headers });
  const archive = (headers: Headers, path: string) =>
    call(ctx.app, { method: 'DELETE', url: `${API}/${path}`, headers });

  async function aUser(username = 'alice') {
    const { user, headers } = await registerUser(ctx.app, { username });
    const [wallet] = await listAccounts(ctx.app, headers);
    const pay = (payment: Payment, overrides: Partial<PayScheduledPaymentBody> = {}) =>
      call(ctx.app, {
        method: 'POST',
        url: `${url}/${payment.id}/pay`,
        headers,
        payload: {
          accountId: wallet.id,
          amount: payment.amount,
          date: '2026-02-03',
          dueDate: payment.dueDate,
          ...overrides,
        },
      });
    return { id: user.id, headers, wallet, pay };
  }

  it('adds payments without recording anything, and lists them by due date', async () => {
    const { headers } = await aUser();
    const { id: categoryId } = await createCategory(ctx.app, headers);
    const { id: activityId } = await createActivity(ctx.app, headers);
    const payload = buildScheduledPaymentPayload({ categoryId, activityId, isApproximate: true });

    const later = await create(headers, payload);
    const sooner = await create(headers, { ...payload, dueDate: '2026-01-05', repeat: 'once' });

    expect(later.statusCode).toBe(201);
    expect(later.json()).toEqual({ ...payload, id: expect.any(String), dueDay: 31 });
    expect(await list(headers)).toEqual([sooner.json(), later.json()]);
    expect(await listTransactions(headers)).toEqual([]);
  });

  it.each([
    { name: 'a blank name', overrides: { name: '  ' } },
    { name: 'a zero amount', overrides: { amount: 0 } },
    { name: 'an unknown repeat', overrides: { repeat: 'weekly' } },
    { name: 'an impossible date', overrides: { dueDate: '2026-02-30' } },
    { name: 'a mistyped year', overrides: { dueDate: '0026-02-20' } },
    { name: 'a missing activity id', overrides: { activityId: undefined } },
  ])('rejects $name', async ({ overrides }) => {
    const { headers } = await aUser();

    const res = await create(headers, { ...buildScheduledPaymentPayload(), ...overrides });

    expect(res.statusCode).toBe(400);
    expect(res.json().code).toBe('VALIDATION_ERROR');
  });

  it("refuses an income, archived, unknown or another user's category", async () => {
    const { headers } = await aUser();
    const bob = await aUser('bob');
    const income = await createCategory(ctx.app, headers, { type: 'income' });
    const archived = await createCategory(ctx.app, headers);
    await archive(headers, `categories/${archived.id}`);
    const bobCategory = await createCategory(ctx.app, bob.headers);
    const payment = await createScheduledPayment(ctx.app, headers);

    for (const categoryId of [income.id, archived.id, NON_EXISTENT_ID, bobCategory.id]) {
      const payload = buildScheduledPaymentPayload({ categoryId });
      for (const res of [
        await create(headers, payload),
        await update(headers, payment.id, payload),
      ]) {
        expect(res.statusCode).toBe(404);
        expect(res.json().code).toBe('CATEGORY_NOT_FOUND');
      }
    }
    expect(await list(headers)).toEqual([payment]);
  });

  it("refuses an archived or another user's activity", async () => {
    const { headers } = await aUser();
    const bob = await aUser('bob');
    const archived = await createActivity(ctx.app, headers);
    await archive(headers, `activities/${archived.id}`);
    const bobActivity = await createActivity(ctx.app, bob.headers);

    for (const activityId of [archived.id, bobActivity.id]) {
      const res = await create(headers, buildScheduledPaymentPayload({ activityId }));

      expect(res.statusCode).toBe(404);
      expect(res.json().code).toBe('ACTIVITY_NOT_FOUND');
    }
  });

  it("never shows, changes, deletes or pays another user's payment", async () => {
    const alice = await aUser();
    const bob = await aUser('bob');
    const payment = await createScheduledPayment(ctx.app, bob.headers);

    expect(await list(alice.headers)).toEqual([]);
    for (const res of [
      await update(alice.headers, payment.id, buildScheduledPaymentPayload()),
      await remove(alice.headers, payment.id),
      await alice.pay(payment),
    ]) {
      expect(res.statusCode).toBe(404);
      expect(res.json().code).toBe('SCHEDULED_PAYMENT_NOT_FOUND');
    }
    expect(await list(bob.headers)).toEqual([payment]);
  });

  it('deletes a payment', async () => {
    const { headers } = await aUser();
    const payment = await createScheduledPayment(ctx.app, headers);

    expect((await remove(headers, payment.id)).statusCode).toBe(204);
    expect(await list(headers)).toEqual([]);
  });

  it('records the expense with the amount paid, and moves the due date', async () => {
    const { headers, wallet, pay } = await aUser();
    const { id: categoryId } = await createCategory(ctx.app, headers);
    const { id: activityId } = await createActivity(ctx.app, headers);
    const payment = await createScheduledPayment(ctx.app, headers, { categoryId, activityId });

    expect((await pay(payment, { amount: 97_500 })).statusCode).toBe(204);

    expect(await listTransactions(headers)).toEqual([
      expect.objectContaining({
        accountId: wallet.id,
        lines: [{ categoryId, amount: 97_500, description: null }],
        activityId,
        type: 'expense',
        amount: 97_500,
        description: 'Internet',
        date: '2026-02-03',
      }),
    ]);
    expect(await list(headers)).toEqual([{ ...payment, dueDate: '2026-02-28' }]);
  });

  it('goes back to the original day after February, even when edited in between', async () => {
    const { headers, pay } = await aUser();
    const payment = await createScheduledPayment(ctx.app, headers);
    await pay(payment);

    const edited = await update(
      headers,
      payment.id,
      buildScheduledPaymentPayload({ dueDate: '2026-02-28', amount: 100_000 }),
    );
    expect(edited.json()).toEqual({
      ...payment,
      amount: 100_000,
      dueDate: '2026-02-28',
      dueDay: 31,
    });
    await pay(edited.json());

    expect(await list(headers)).toMatchObject([{ dueDate: '2026-03-31' }]);
  });

  it('follows the new day when the due date is changed', async () => {
    const { headers, pay } = await aUser();
    const payment = await createScheduledPayment(ctx.app, headers);

    const edited = await update(
      headers,
      payment.id,
      buildScheduledPaymentPayload({ dueDate: '2026-02-10' }),
    );
    await pay(edited.json());

    expect(await list(headers)).toMatchObject([{ dueDate: '2026-03-10', dueDay: 10 }]);
  });

  it('removes a one-time payment once paid', async () => {
    const { headers, pay } = await aUser();
    const payment = await createScheduledPayment(ctx.app, headers, { repeat: 'once' });

    expect((await pay(payment)).statusCode).toBe(204);

    expect(await list(headers)).toEqual([]);
    expect(await listTransactions(headers)).toHaveLength(1);
  });

  it('pays the same due date only once when it is sent twice at once', async () => {
    const { headers, pay } = await aUser();
    const payment = await createScheduledPayment(ctx.app, headers);

    const responses = await Promise.all([pay(payment), pay(payment)]);

    expect(responses.map((res) => res.statusCode).sort()).toEqual([204, 409]);
    expect(responses.find((res) => res.statusCode === 409)?.json().code).toBe(
      'SCHEDULED_PAYMENT_CHANGED',
    );
    expect(await listTransactions(headers)).toHaveLength(1);
    expect(await list(headers)).toMatchObject([{ dueDate: '2026-02-28' }]);
  });

  it("refuses to pay from another user's account", async () => {
    const { headers, pay } = await aUser();
    const bob = await aUser('bob');
    const payment = await createScheduledPayment(ctx.app, headers);

    const res = await pay(payment, { accountId: bob.wallet.id });

    expect(res.statusCode).toBe(404);
    expect(res.json().code).toBe('ACCOUNT_NOT_FOUND');
    expect(await list(headers)).toEqual([payment]);
  });

  it('keeps the due date when the expense cannot be saved', async () => {
    const { headers, pay } = await aUser();
    const payment = await createScheduledPayment(ctx.app, headers);
    await failWritesTo(ctx.app, 'entry_lines', 'INSERT');

    expect((await pay(payment)).statusCode).toBe(500);

    expect(await list(headers)).toEqual([payment]);
    expect(await listTransactions(headers)).toEqual([]);
  });

  it('can still be edited and paid when its category and activity are archived', async () => {
    const { headers, pay } = await aUser();
    const { id: categoryId } = await createCategory(ctx.app, headers);
    const { id: activityId } = await createActivity(ctx.app, headers);
    const payment = await createScheduledPayment(ctx.app, headers, { categoryId, activityId });
    await archive(headers, `categories/${categoryId}`);
    await archive(headers, `activities/${activityId}`);

    const edited = await update(
      headers,
      payment.id,
      buildScheduledPaymentPayload({ categoryId, activityId, amount: 1 }),
    );

    expect(edited.statusCode).toBe(200);
    expect((await pay(edited.json())).statusCode).toBe(204);
    expect(await listTransactions(headers)).toMatchObject([
      { lines: [{ categoryId }], activityId },
    ]);
  });

  it('is deleted with its user', async () => {
    const { id, headers } = await aUser();
    const { id: categoryId } = await createCategory(ctx.app, headers);
    await createScheduledPayment(ctx.app, headers, { categoryId });

    await ctx.app.db.delete(users).where(eq(users.id, id));

    expect(await ctx.app.db.select().from(scheduledPayments)).toEqual([]);
  });
});

import { describe, expect, it } from 'vitest';
import { journalEntries, users } from '@compta/db';
import { lastEmailToken, setupTestApp } from '../helpers/app.js';
import { API, call } from '../helpers/api.js';
import { buildRegisterPayload, registerUser } from '../helpers/auth.js';
import {
  buildTransactionPayload,
  buildTransferPayload,
  createAccount,
  createTransaction,
  listAccounts,
} from '../helpers/data.js';
import { findLines } from '../helpers/db.js';

async function statusesOf(requests: Promise<{ statusCode: number }>[]) {
  return (await Promise.all(requests)).map((r) => r.statusCode).sort((a, b) => a - b);
}

describe('concurrent requests', () => {
  const ctx = setupTestApp();

  const post = (path: string, payload?: object, extra: object = {}) =>
    call(ctx.app, { method: 'POST', url: `${API}/auth/${path}`, payload, ...extra });

  it('registers one user when the same email signs up twice at once', async () => {
    const payload = buildRegisterPayload();

    const statuses = await statusesOf([post('register', payload), post('register', payload)]);

    expect(statuses).toEqual([201, 409]);
    expect(await ctx.app.db.select().from(users)).toHaveLength(1);
  });

  it('accepts a refresh token only once when it is used twice at once', async () => {
    const alice = await registerUser(ctx.app);
    const withCookie = { cookies: { refreshToken: alice.refreshToken } };

    const statuses = await statusesOf([
      post('refresh', undefined, withCookie),
      post('refresh', undefined, withCookie),
    ]);

    expect(statuses).toEqual([200, 401]);
  });

  it('consumes a verification token only once when it is used twice at once', async () => {
    await registerUser(ctx.app);
    const payload = { verificationToken: lastEmailToken(ctx.sendEmail) };

    const statuses = await statusesOf([
      post('verify-email', payload),
      post('verify-email', payload),
    ]);

    expect(statuses).toEqual([204, 400]);
  });

  it('consumes a password reset token only once when it is used twice at once', async () => {
    const alice = await registerUser(ctx.app);
    await post('forgot-password', { email: alice.email });
    const token = lastEmailToken(ctx.sendEmail);

    const statuses = await statusesOf([
      post('reset-password', { passwordResetToken: token, newPassword: 'first-password' }),
      post('reset-password', { passwordResetToken: token, newPassword: 'second-password' }),
    ]);

    expect(statuses).toEqual([204, 400]);
  });

  it('never deletes both accounts when the last two are deleted at once', async () => {
    const alice = await registerUser(ctx.app);
    const [personal] = await listAccounts(ctx.app, alice.headers);
    const savings = await createAccount(ctx.app, alice.headers);
    const remove = (id: string) =>
      call(ctx.app, { method: 'DELETE', url: `${API}/accounts/${id}`, headers: alice.headers });

    const statuses = await statusesOf([remove(personal.id), remove(savings.id)]);

    expect(statuses).toEqual([204, 409]);
    expect(await listAccounts(ctx.app, alice.headers)).toHaveLength(1);
  });

  it('keeps an entry balanced when it is edited several times at once', async () => {
    const alice = await registerUser(ctx.app);
    const [personal] = await listAccounts(ctx.app, alice.headers);
    const transaction = await createTransaction(ctx.app, alice.headers, personal.id);
    const edit = (amount: number) =>
      call(ctx.app, {
        method: 'PUT',
        url: `${API}/transactions/${transaction.id}`,
        headers: alice.headers,
        payload: buildTransactionPayload(personal.id, { amount }),
      });

    const statuses = await statusesOf([edit(100), edit(200), edit(300)]);

    expect(statuses).toEqual([200, 200, 200]);
    const lines = await findLines(ctx.app, transaction.id);
    expect(lines).toHaveLength(2);
    expect(lines[0].amount).toBe(-lines[1].amount);
  });

  it('never gives an account two opening balances', async () => {
    const alice = await registerUser(ctx.app);
    const [personal] = await listAccounts(ctx.app, alice.headers);
    const setOpening = (amount: number) =>
      call(ctx.app, {
        method: 'PUT',
        url: `${API}/accounts/${personal.id}`,
        headers: alice.headers,
        payload: { name: 'Personal', openingBalance: { amount, date: '2026-01-01' } },
      });

    const statuses = await statusesOf([setOpening(100), setOpening(200), setOpening(300)]);

    expect(statuses).toEqual([200, 200, 200]);
    expect(await ctx.app.db.select().from(journalEntries)).toHaveLength(1);
    expect(await listAccounts(ctx.app, alice.headers)).toHaveLength(1);
  });

  it('never blocks transfers in both directions while an account is deleted', async () => {
    const alice = await registerUser(ctx.app);
    const [personal] = await listAccounts(ctx.app, alice.headers);
    const savings = await createAccount(ctx.app, alice.headers);
    const other = await createAccount(ctx.app, alice.headers);
    const transfer = (from: string, to: string) =>
      call(ctx.app, {
        method: 'POST',
        url: `${API}/transactions/transfers`,
        headers: alice.headers,
        payload: buildTransferPayload(from, to),
      });

    const statuses = await statusesOf([
      transfer(personal.id, savings.id),
      transfer(savings.id, personal.id),
      call(ctx.app, {
        method: 'DELETE',
        url: `${API}/accounts/${other.id}`,
        headers: alice.headers,
      }),
    ]);

    expect(statuses).toEqual([201, 201, 204]);
  });
});

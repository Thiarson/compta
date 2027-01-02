import { describe, expect, it } from 'vitest';
import { setupTestApp } from '../helpers/app.js';
import { API, call } from '../helpers/api.js';
import { registerUser } from '../helpers/auth.js';
import {
  buildProjectPayload,
  createCategory,
  createProject,
  createTransaction,
  listAccounts,
} from '../helpers/data.js';

import type {
  AllProjectsResponse,
  AllTransactionResponse,
  FinishProjectBody,
} from '@compta/contracts';

const NON_EXISTENT_ID = '00000000-0000-4000-8000-000000000000';

describe('projects', () => {
  const ctx = setupTestApp();

  type Headers = Record<string, string>;
  const list = async (headers: Headers) =>
    (
      await call(ctx.app, { method: 'GET', url: `${API}/projects`, headers })
    ).json() as AllProjectsResponse;
  const create = (headers: Headers, payload: object) =>
    call(ctx.app, { method: 'POST', url: `${API}/projects`, headers, payload });
  const update = (headers: Headers, id: string, payload: object) =>
    call(ctx.app, { method: 'PUT', url: `${API}/projects/${id}`, headers, payload });
  const remove = (headers: Headers, id: string) =>
    call(ctx.app, { method: 'DELETE', url: `${API}/projects/${id}`, headers });
  const move = (headers: Headers, id: string, type: string, amount: number, date = '2026-01-15') =>
    call(ctx.app, {
      method: 'POST',
      url: `${API}/projects/${id}/moves`,
      headers,
      payload: { type, amount, date },
    });

  const removeMove = (headers: Headers, id: string, moveId: string) =>
    call(ctx.app, { method: 'DELETE', url: `${API}/projects/${id}/moves/${moveId}`, headers });
  const finish = (headers: Headers, id: string, purchase: FinishProjectBody['purchase']) =>
    call(ctx.app, {
      method: 'POST',
      url: `${API}/projects/${id}/finish`,
      headers,
      payload: { date: '2026-03-01', purchase },
    });
  const listTransactions = async (headers: Headers) =>
    (
      await call(ctx.app, { method: 'GET', url: `${API}/transactions`, headers })
    ).json() as AllTransactionResponse;
  async function registerWithMoney(amount = 1000) {
    const { headers } = await registerUser(ctx.app);
    const [wallet] = await listAccounts(ctx.app, headers);
    await createTransaction(ctx.app, headers, wallet.id, { type: 'income', amount });
    return { headers, wallet };
  }
  const aMove = (amount: number, date = '2026-01-15') => ({
    id: expect.any(String) as string,
    amount,
    date,
  });

  it('lists monthly savings first, then the soonest target date', async () => {
    const { headers } = await registerUser(ctx.app);
    await createProject(ctx.app, headers, { name: 'House' });
    await createProject(ctx.app, headers, { name: 'Laptop', targetDate: '2026-09-01' });
    await createProject(ctx.app, headers, { name: 'School', targetDate: '2026-06-01' });
    const monthly = await createProject(ctx.app, headers, { name: 'Savings', kind: 'monthly' });

    const projects = await list(headers);

    expect(projects.map(({ name }) => name)).toEqual(['Savings', 'School', 'Laptop', 'House']);
    expect(projects[0]).toEqual({
      id: monthly.id,
      name: 'Savings',
      kind: 'monthly',
      amount: 1000,
      targetDate: null,
      finishedOn: null,
      moves: [],
    });
  });

  it.each([
    { name: 'a blank name', payload: { name: '  ' } },
    { name: 'an amount of 0', payload: { amount: 0 } },
    { name: 'an unknown kind', payload: { kind: 'yearly' } },
    { name: 'an invalid date', payload: { targetDate: '2026-02-30' } },
    {
      name: 'a target date on monthly savings',
      payload: { kind: 'monthly', targetDate: '2026-06-01' },
    },
  ])('rejects $name', async ({ payload }) => {
    const { headers } = await registerUser(ctx.app);
    const project = await createProject(ctx.app, headers);
    const body = { ...buildProjectPayload(), ...payload };

    expect((await create(headers, body)).statusCode).toBe(400);
    expect((await update(headers, project.id, body)).statusCode).toBe(400);
    expect(await list(headers)).toEqual([project]);
  });

  it('edits a project and keeps what was set aside', async () => {
    const { headers } = await registerWithMoney();
    const { id } = await createProject(ctx.app, headers, { targetDate: '2026-06-01' });
    await move(headers, id, 'add', 300);

    const changes = { name: 'Savings', kind: 'monthly', amount: 50, targetDate: null };
    expect((await update(headers, id, changes)).statusCode).toBe(204);

    expect(await list(headers)).toEqual([
      { id, ...changes, finishedOn: null, moves: [aMove(300)] },
    ]);
  });

  it('adds and takes back money without changing any account', async () => {
    const { headers } = await registerWithMoney();
    const before = await listTransactions(headers);
    const { id } = await createProject(ctx.app, headers);

    expect((await move(headers, id, 'add', 300)).statusCode).toBe(204);
    expect((await move(headers, id, 'withdraw', 300, '2026-02-01')).statusCode).toBe(204);

    expect((await list(headers))[0].moves).toEqual([aMove(300), aMove(-300, '2026-02-01')]);
    expect(await listTransactions(headers)).toEqual(before);
  });

  it('never takes back more than what is set aside, even at once', async () => {
    const { headers } = await registerWithMoney();
    const { id } = await createProject(ctx.app, headers);
    await move(headers, id, 'add', 300);

    const tooMuch = await move(headers, id, 'withdraw', 301);
    expect(tooMuch.statusCode).toBe(409);
    expect(tooMuch.json().code).toBe('PROJECT_OVERDRAWN');

    const results = await Promise.all([1, 2, 3].map(() => move(headers, id, 'withdraw', 200)));
    expect(results.map(({ statusCode }) => statusCode).sort()).toEqual([204, 409, 409]);
  });

  it('never sets aside more than what is free, even at once in two projects', async () => {
    const { headers } = await registerWithMoney(1000);
    const first = await createProject(ctx.app, headers);
    const second = await createProject(ctx.app, headers);

    const tooMuch = await move(headers, first.id, 'add', 1001);
    expect(tooMuch.statusCode).toBe(409);
    expect(tooMuch.json().code).toBe('NOT_ENOUGH_FREE_MONEY');

    const results = await Promise.all(
      [first, second, first].map(({ id }) => move(headers, id, 'add', 600)),
    );
    expect(results.map(({ statusCode }) => statusCode).sort()).toEqual([204, 409, 409]);
    expect((await move(headers, second.id, 'add', 400)).statusCode).toBe(204);
  });

  it('deletes a move, unless the money is no longer there', async () => {
    const { headers } = await registerWithMoney(1000);
    const { id } = await createProject(ctx.app, headers);
    const other = await createProject(ctx.app, headers);
    await move(headers, id, 'add', 1000);
    await move(headers, id, 'withdraw', 400, '2026-02-01');
    const [added, takenBack] = (await list(headers)).find((project) => project.id === id)!.moves;

    const overdrawn = await removeMove(headers, id, added.id);
    expect(overdrawn.json().code).toBe('PROJECT_OVERDRAWN');
    await move(headers, other.id, 'add', 400);
    const notFree = await removeMove(headers, id, takenBack.id);
    expect(notFree.json().code).toBe('NOT_ENOUGH_FREE_MONEY');
    expect((await removeMove(headers, other.id, takenBack.id)).statusCode).toBe(404);

    await remove(headers, other.id);
    expect((await removeMove(headers, id, takenBack.id)).statusCode).toBe(204);
    expect((await list(headers))[0].moves).toEqual([added]);
  });

  it('finishes a project with its expense, and frees its money', async () => {
    const { headers, wallet } = await registerWithMoney(1000);
    const { id: categoryId } = await createCategory(ctx.app, headers);
    const { id } = await createProject(ctx.app, headers, { name: 'Laptop' });
    const other = await createProject(ctx.app, headers);
    await move(headers, id, 'add', 1000);

    const purchase = { accountId: wallet.id, categoryId, amount: 900 };
    expect((await finish(headers, id, purchase)).statusCode).toBe(204);

    const project = (await list(headers)).find((listed) => listed.id === id)!;
    expect(project).toMatchObject({ finishedOn: '2026-03-01', moves: [aMove(1000)] });
    expect(await listTransactions(headers)).toContainEqual(
      expect.objectContaining({
        accountId: wallet.id,
        amount: 900,
        lines: [{ categoryId, amount: 900, description: null }],
        type: 'expense',
        description: 'Laptop',
        date: '2026-03-01',
      }),
    );
    expect((await move(headers, other.id, 'add', 101)).statusCode).toBe(409);
    expect((await move(headers, other.id, 'add', 100)).statusCode).toBe(204);
    for (const res of [
      await finish(headers, id, purchase),
      await move(headers, id, 'withdraw', 1),
      await removeMove(headers, id, project.moves[0].id),
      await update(headers, id, buildProjectPayload()),
    ]) {
      expect(res.statusCode).toBe(404);
    }
    expect((await remove(headers, id)).statusCode).toBe(204);
  });

  it('finishes a project without an expense, but not monthly savings', async () => {
    const { headers } = await registerUser(ctx.app);
    const project = await createProject(ctx.app, headers);
    const monthly = await createProject(ctx.app, headers, { kind: 'monthly' });

    expect((await finish(headers, project.id, null)).statusCode).toBe(204);
    expect((await finish(headers, monthly.id, null)).statusCode).toBe(400);
    expect(await listTransactions(headers)).toEqual([]);
  });

  it('keeps the project open when its expense is refused', async () => {
    const { headers } = await registerUser(ctx.app);
    const { id } = await createProject(ctx.app, headers);

    const purchase = { accountId: NON_EXISTENT_ID, categoryId: null, amount: 900 };
    expect((await finish(headers, id, purchase)).json().code).toBe('ACCOUNT_NOT_FOUND');

    expect((await list(headers))[0].finishedOn).toBeNull();
  });

  it('deletes a project with its moves', async () => {
    const { headers } = await registerWithMoney();
    const { id } = await createProject(ctx.app, headers);
    await move(headers, id, 'add', 300);

    expect((await remove(headers, id)).statusCode).toBe(204);

    expect(await list(headers)).toEqual([]);
    expect((await remove(headers, id)).statusCode).toBe(404);
  });

  it("answers 404 for unknown projects and another user's, and leaves them intact", async () => {
    const alice = await registerUser(ctx.app);
    const bob = await registerUser(ctx.app, { username: 'bob' });
    const project = await createProject(ctx.app, bob.headers);

    expect(await list(alice.headers)).toEqual([]);
    for (const id of [project.id, NON_EXISTENT_ID]) {
      for (const res of [
        await update(alice.headers, id, buildProjectPayload({ name: 'Hacked' })),
        await remove(alice.headers, id),
        await move(alice.headers, id, 'add', 100),
        await removeMove(alice.headers, id, NON_EXISTENT_ID),
        await finish(alice.headers, id, null),
      ]) {
        expect(res.statusCode).toBe(404);
        expect(res.json().code).toBe('PROJECT_NOT_FOUND');
      }
    }
    expect(await list(bob.headers)).toEqual([project]);
  });
});

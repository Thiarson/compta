import { eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { activities } from '@compta/db';
import { setupTestApp } from '../helpers/app.js';
import { API, call } from '../helpers/api.js';
import { registerUser } from '../helpers/auth.js';
import {
  createAccount,
  createActivity,
  createCategory,
  createTransaction,
  listAccounts,
} from '../helpers/data.js';

import type { ActivityReportResponse, AllActivitiesResponse } from '@compta/contracts';

const NON_EXISTENT_ID = '00000000-0000-4000-8000-000000000000';

describe('activities', () => {
  const ctx = setupTestApp();

  type Headers = Record<string, string>;
  const list = async (headers: Headers) =>
    (
      await call(ctx.app, { method: 'GET', url: `${API}/activities`, headers })
    ).json() as AllActivitiesResponse;
  const create = (headers: Headers, payload: object) =>
    call(ctx.app, { method: 'POST', url: `${API}/activities`, headers, payload });
  const rename = (headers: Headers, id: string, name: string) =>
    call(ctx.app, { method: 'PUT', url: `${API}/activities/${id}`, headers, payload: { name } });
  const archive = (headers: Headers, id: string) =>
    call(ctx.app, { method: 'DELETE', url: `${API}/activities/${id}`, headers });

  it('adds an activity, then one inside it', async () => {
    const alice = await registerUser(ctx.app);
    expect(await list(alice.headers)).toEqual([]);

    const parent = await create(alice.headers, { name: 'Garden', parentId: null });
    const child = await create(alice.headers, { name: 'Orchard', parentId: parent.json().id });

    expect(parent.statusCode).toBe(201);
    expect(parent.json()).toEqual({
      id: expect.any(String),
      parentId: null,
      name: 'Garden',
      isArchived: false,
    });
    expect(child.statusCode).toBe(201);
    expect(child.json().parentId).toBe(parent.json().id);
    expect(await list(alice.headers)).toEqual([parent.json(), child.json()]);
  });

  it.each([
    { name: 'a 1-character name', payload: { name: 'a', parentId: null } },
    { name: 'a blank name', payload: { name: '   ', parentId: null } },
    { name: 'a missing name', payload: { parentId: null } },
    { name: 'a missing parent id', payload: { name: 'Garden' } },
    { name: 'a non-uuid parent id', payload: { name: 'Garden', parentId: 'abc' } },
  ])('rejects $name', async ({ payload }) => {
    const alice = await registerUser(ctx.app);

    const res = await create(alice.headers, payload);

    expect(res.statusCode).toBe(400);
    expect(res.json().code).toBe('VALIDATION_ERROR');
  });

  it("refuses a third level, and an archived, unknown or another user's parent", async () => {
    const alice = await registerUser(ctx.app);
    const bob = await registerUser(ctx.app, { username: 'bob' });
    const parent = await createActivity(ctx.app, alice.headers);
    const child = await createActivity(ctx.app, alice.headers, { parentId: parent.id });
    const archived = await createActivity(ctx.app, alice.headers);
    await archive(alice.headers, archived.id);
    const bobActivity = await createActivity(ctx.app, bob.headers);
    const before = await list(alice.headers);

    for (const parentId of [child.id, archived.id, NON_EXISTENT_ID, bobActivity.id]) {
      const res = await create(alice.headers, { name: 'Orchard', parentId });

      expect(res.statusCode).toBe(404);
      expect(res.json().code).toBe('ACTIVITY_NOT_FOUND');
    }
    expect(await list(alice.headers)).toEqual(before);
  });

  it('renames an activity', async () => {
    const alice = await registerUser(ctx.app);
    const activity = await createActivity(ctx.app, alice.headers);

    const res = await rename(alice.headers, activity.id, 'Orchard');

    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ ...activity, name: 'Orchard' });
    expect(await list(alice.headers)).toEqual([res.json()]);
  });

  it('archives an activity with its children: still listed, but no longer editable', async () => {
    const alice = await registerUser(ctx.app);
    const parent = await createActivity(ctx.app, alice.headers);
    const child = await createActivity(ctx.app, alice.headers, { parentId: parent.id });
    const other = await createActivity(ctx.app, alice.headers);

    expect((await archive(alice.headers, parent.id)).statusCode).toBe(204);

    expect(await list(alice.headers)).toEqual([
      { ...parent, isArchived: true },
      { ...child, isArchived: true },
      other,
    ]);
    expect((await rename(alice.headers, child.id, 'Orchard')).statusCode).toBe(404);
    expect((await archive(alice.headers, parent.id)).statusCode).toBe(404);
  });

  it('leaves the parent active when a child is archived', async () => {
    const alice = await registerUser(ctx.app);
    const parent = await createActivity(ctx.app, alice.headers);
    const child = await createActivity(ctx.app, alice.headers, { parentId: parent.id });

    await archive(alice.headers, child.id);

    expect(await list(alice.headers)).toEqual([parent, { ...child, isArchived: true }]);
  });

  it('never leaves an active child under a parent archived at the same time', async () => {
    const alice = await registerUser(ctx.app);
    const parent = await createActivity(ctx.app, alice.headers);

    await Promise.all([
      create(alice.headers, { name: 'Orchard', parentId: parent.id }),
      archive(alice.headers, parent.id),
      create(alice.headers, { name: 'Pond', parentId: parent.id }),
    ]);

    expect((await list(alice.headers)).filter((activity) => !activity.isArchived)).toEqual([]);
  });

  it("never shows or changes another user's activity", async () => {
    const alice = await registerUser(ctx.app);
    const bob = await registerUser(ctx.app, { username: 'bob' });
    const activity = await createActivity(ctx.app, bob.headers);

    expect(await list(alice.headers)).toEqual([]);
    for (const res of [
      await rename(alice.headers, activity.id, 'Hacked'),
      await archive(alice.headers, activity.id),
    ]) {
      expect(res.statusCode).toBe(404);
      expect(res.json().code).toBe('ACTIVITY_NOT_FOUND');
    }
    expect(await list(bob.headers)).toEqual([activity]);
  });

  it("refuses another user's parent in the database itself", async () => {
    const alice = await registerUser(ctx.app);
    const bob = await registerUser(ctx.app, { username: 'bob' });
    const activity = await createActivity(ctx.app, alice.headers);
    const bobActivity = await createActivity(ctx.app, bob.headers);

    await expect(
      ctx.app.db
        .update(activities)
        .set({ parentId: bobActivity.id })
        .where(eq(activities.id, activity.id)),
    ).rejects.toMatchObject({ cause: { code: '23503' } });
  });

  describe('GET /activities/report', () => {
    const getReport = (headers: Headers, period: string) =>
      call(ctx.app, { method: 'GET', url: `${API}/activities/report?period=${period}`, headers });

    async function reportOf(headers: Headers, activityId: string, period = '2026-01') {
      const rows = (await getReport(headers, period)).json() as ActivityReportResponse;
      return rows
        .filter((row) => row.activityId === activityId)
        .map(({ categoryId, type, amount }) => ({ categoryId, type, amount }))
        .sort((a, b) => a.amount - b.amount);
    }

    async function aUserWithActivities() {
      const alice = await registerUser(ctx.app);
      const [account] = await listAccounts(ctx.app, alice.headers);
      const parent = await createActivity(ctx.app, alice.headers);
      const child = await createActivity(ctx.app, alice.headers, { parentId: parent.id });
      const record = (overrides: Record<string, unknown>, accountId = account.id) =>
        createTransaction(ctx.app, alice.headers, accountId, overrides);
      return { ...alice, parent, child, record };
    }

    it('totals each category, counting the children in their parent', async () => {
      const { headers, parent, child, record } = await aUserWithActivities();
      const { id: categoryId } = await createCategory(ctx.app, headers);
      await record({ activityId: parent.id, categoryId, amount: 100 });
      await record({ activityId: child.id, categoryId, amount: 20 });
      await record({ activityId: child.id, amount: 3 });
      await record({ activityId: child.id, type: 'income', amount: 1000 });
      await record({ categoryId, amount: 5000 });

      expect(await reportOf(headers, child.id)).toEqual([
        { categoryId: null, type: 'expense', amount: 3 },
        { categoryId, type: 'expense', amount: 20 },
        { categoryId: null, type: 'income', amount: 1000 },
      ]);
      expect(await reportOf(headers, parent.id)).toEqual([
        { categoryId: null, type: 'expense', amount: 3 },
        { categoryId, type: 'expense', amount: 120 },
        { categoryId: null, type: 'income', amount: 1000 },
      ]);
    });

    it('covers the whole month or year and nothing else', async () => {
      const { headers, parent, record } = await aUserWithActivities();
      const days = ['2025-11-30', '2025-12-01', '2025-12-31', '2026-01-01'];
      for (const [i, date] of days.entries()) {
        await record({ activityId: parent.id, date, amount: 10 ** i });
      }

      expect(await reportOf(headers, parent.id, '2025-12')).toMatchObject([{ amount: 110 }]);
      expect(await reportOf(headers, parent.id, '2025')).toMatchObject([{ amount: 111 }]);
    });

    it('covers everything without a period', async () => {
      const { headers, parent, record } = await aUserWithActivities();
      await record({ activityId: parent.id, date: '2024-02-29', amount: 1 });
      await record({ activityId: parent.id, date: '2026-01-01', amount: 10 });

      const res = await call(ctx.app, {
        method: 'GET',
        url: `${API}/activities/report`,
        headers,
      });

      expect(res.json()).toEqual([
        { activityId: parent.id, categoryId: null, type: 'expense', amount: 11 },
      ]);
    });

    it('leaves out deleted transactions', async () => {
      const { headers, parent, record } = await aUserWithActivities();
      const { id } = await record({ activityId: parent.id });
      await call(ctx.app, { method: 'DELETE', url: `${API}/transactions/${id}`, headers });

      expect(await reportOf(headers, parent.id)).toEqual([]);
    });

    it('does not change when the activity, the category or the account is removed', async () => {
      const { headers, parent, child, record } = await aUserWithActivities();
      const savings = await createAccount(ctx.app, headers);
      const { id: categoryId } = await createCategory(ctx.app, headers);
      await record({ activityId: child.id, categoryId }, savings.id);
      const before = (await getReport(headers, '2026-01')).json();
      expect(before).toHaveLength(2);

      for (const path of [
        `activities/${parent.id}`,
        `categories/${categoryId}`,
        `accounts/${savings.id}`,
      ]) {
        const res = await call(ctx.app, { method: 'DELETE', url: `${API}/${path}`, headers });
        expect(res.statusCode).toBe(204);
      }

      expect((await getReport(headers, '2026-01')).json()).toEqual(before);
    });

    it("never includes another user's activities", async () => {
      const { parent, record } = await aUserWithActivities();
      await record({ activityId: parent.id });
      const bob = await registerUser(ctx.app, { username: 'bob' });

      expect((await getReport(bob.headers, '2026-01')).json()).toEqual([]);
    });

    it.each(['', '26', '2026-13', '2026-1', '0000-01', '2026-01-01'])(
      'rejects the period "%s"',
      async (period) => {
        const alice = await registerUser(ctx.app);

        const res = await getReport(alice.headers, period);

        expect(res.statusCode).toBe(400);
        expect(res.json().code).toBe('VALIDATION_ERROR');
      },
    );
  });
});

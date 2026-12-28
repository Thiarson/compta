import { eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { accounts } from '@compta/db';
import { setupTestApp } from '../helpers/app.js';
import { API, call } from '../helpers/api.js';
import { registerUser } from '../helpers/auth.js';
import { createCategory, listAccounts } from '../helpers/data.js';

const NON_EXISTENT_ID = '00000000-0000-4000-8000-000000000000';

describe('categories', () => {
  const ctx = setupTestApp();

  type Headers = Record<string, string>;
  const list = async (headers: Headers) =>
    (await call(ctx.app, { method: 'GET', url: `${API}/categories`, headers })).json();
  const create = (headers: Headers, payload: object) =>
    call(ctx.app, { method: 'POST', url: `${API}/categories`, headers, payload });
  const rename = (headers: Headers, id: string, name: string) =>
    call(ctx.app, { method: 'PUT', url: `${API}/categories/${id}`, headers, payload: { name } });
  const archive = (headers: Headers, id: string) =>
    call(ctx.app, { method: 'DELETE', url: `${API}/categories/${id}`, headers });

  const findAccounts = (userId: string) =>
    ctx.app.db.select().from(accounts).where(eq(accounts.userId, userId)).orderBy(accounts.id);

  it('lists nothing for a new user: built-in categories stay hidden', async () => {
    const alice = await registerUser(ctx.app);

    expect(await list(alice.headers)).toEqual([]);
  });

  it.each(['income', 'expense'])('adds an %s category', async (type) => {
    const alice = await registerUser(ctx.app);

    const res = await create(alice.headers, { name: 'Food', type });

    expect(res.statusCode).toBe(201);
    expect(res.json()).toEqual({ id: expect.any(String), name: 'Food', type, isArchived: false });
    expect(await list(alice.headers)).toEqual([res.json()]);
  });

  it('keeps categories out of the accounts', async () => {
    const alice = await registerUser(ctx.app);
    const category = await createCategory(ctx.app, alice.headers);

    const res = await call(ctx.app, {
      method: 'DELETE',
      url: `${API}/accounts/${category.id}`,
      headers: alice.headers,
    });

    expect(res.statusCode).toBe(404);
    expect(await listAccounts(ctx.app, alice.headers)).toHaveLength(1);
  });

  it.each([
    { name: 'a 1-character name', payload: { name: 'a', type: 'expense' } },
    { name: 'a blank name', payload: { name: '   ', type: 'expense' } },
    { name: 'a 51-character name', payload: { name: 'a'.repeat(51), type: 'expense' } },
    { name: 'a missing name', payload: { type: 'expense' } },
    { name: 'a missing type', payload: { name: 'Food' } },
    { name: 'an unknown type', payload: { name: 'Food', type: 'asset' } },
  ])('rejects $name', async ({ payload }) => {
    const alice = await registerUser(ctx.app);

    const res = await create(alice.headers, payload);

    expect(res.statusCode).toBe(400);
    expect(res.json().code).toBe('VALIDATION_ERROR');
  });

  it('renames a category', async () => {
    const alice = await registerUser(ctx.app);
    const category = await createCategory(ctx.app, alice.headers);

    const res = await rename(alice.headers, category.id, 'Groceries');

    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ ...category, name: 'Groceries' });
    expect(await list(alice.headers)).toEqual([res.json()]);
  });

  it('archives a category: still listed, but no longer editable', async () => {
    const alice = await registerUser(ctx.app);
    const category = await createCategory(ctx.app, alice.headers);

    expect((await archive(alice.headers, category.id)).statusCode).toBe(204);

    expect(await list(alice.headers)).toEqual([{ ...category, isArchived: true }]);
    expect((await rename(alice.headers, category.id, 'Groceries')).statusCode).toBe(404);
    expect((await archive(alice.headers, category.id)).statusCode).toBe(404);
  });

  it("never shows or changes another user's category", async () => {
    const alice = await registerUser(ctx.app);
    const bob = await registerUser(ctx.app, { username: 'bob' });
    const category = await createCategory(ctx.app, bob.headers);

    expect(await list(alice.headers)).toEqual([]);
    for (const res of [
      await rename(alice.headers, category.id, 'Hacked'),
      await archive(alice.headers, category.id),
    ]) {
      expect(res.statusCode).toBe(404);
      expect(res.json().code).toBe('CATEGORY_NOT_FOUND');
    }
    expect(await list(bob.headers)).toEqual([category]);
  });

  it('answers 404 for wallets, built-in accounts and unknown ids, and leaves them intact', async () => {
    const alice = await registerUser(ctx.app);
    const before = await findAccounts(alice.user.id);

    for (const id of [...before.map((account) => account.id), NON_EXISTENT_ID]) {
      expect((await rename(alice.headers, id, 'Hacked')).statusCode).toBe(404);
      expect((await archive(alice.headers, id)).statusCode).toBe(404);
    }

    expect(await findAccounts(alice.user.id)).toEqual(before);
  });
});

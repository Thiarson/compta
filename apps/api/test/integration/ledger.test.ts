import { and, eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { accounts, entryLines, journalEntries, users } from '@compta/db';
import { setupTestApp } from '../helpers/app.js';
import { registerUser } from '../helpers/auth.js';
import { createTransaction, listAccounts } from '../helpers/data.js';

const UNBALANCED = { code: '23514', message: expect.stringContaining('not balanced') };
const FOREIGN_KEY_VIOLATION = { code: '23503' };

describe('ledger constraints', () => {
  const ctx = setupTestApp();

  async function aUser(username: string) {
    const user = await registerUser(ctx.app, { username });
    const [wallet] = await listAccounts(ctx.app, user.headers);
    const [category] = await ctx.app.db
      .select({ id: accounts.id })
      .from(accounts)
      .where(and(eq(accounts.userId, user.user.id), eq(accounts.key, 'uncategorized_expense')));
    return { id: user.user.id, headers: user.headers, wallet, category };
  }

  let alice: Awaited<ReturnType<typeof aUser>>;
  beforeEach(async () => {
    alice = await aUser('alice');
  });

  function saveEntry(lines: { accountId: string; amount: number }[]) {
    return ctx.app.db.transaction(async (tx) => {
      const userId = alice.id;
      const [entry] = await tx
        .insert(journalEntries)
        .values({ userId, date: '2026-01-15' })
        .returning();
      if (lines.length > 0) {
        await tx
          .insert(entryLines)
          .values(lines.map((line) => ({ ...line, userId, entryId: entry.id })));
      }
    });
  }

  it('accepts lines that add up to zero, beyond the range of an integer', async () => {
    const amount = 5_000_000_000;

    await saveEntry([
      { accountId: alice.wallet.id, amount: -amount },
      { accountId: alice.category.id, amount },
    ]);

    const lines = await ctx.app.db.select({ amount: entryLines.amount }).from(entryLines);
    expect(lines.map((line) => line.amount).sort()).toEqual([-amount, amount]);
  });

  it('refuses lines that do not add up to zero', async () => {
    const saved = saveEntry([
      { accountId: alice.wallet.id, amount: -100 },
      { accountId: alice.category.id, amount: 99 },
    ]);

    await expect(saved).rejects.toMatchObject(UNBALANCED);
    expect(await ctx.app.db.select().from(journalEntries)).toHaveLength(0);
  });

  it('refuses an entry without lines', async () => {
    await expect(saveEntry([])).rejects.toMatchObject(UNBALANCED);
  });

  it('refuses to change or delete a single line', async () => {
    const { id } = await createTransaction(ctx.app, alice.headers, alice.wallet.id);
    const walletLine = and(eq(entryLines.entryId, id), eq(entryLines.accountId, alice.wallet.id));

    await expect(
      ctx.app.db.update(entryLines).set({ amount: -1 }).where(walletLine),
    ).rejects.toMatchObject({ cause: UNBALANCED });
    await expect(ctx.app.db.delete(entryLines).where(walletLine)).rejects.toMatchObject({
      cause: UNBALANCED,
    });
  });

  it("refuses a line on another user's account", async () => {
    const bob = await aUser('bob');

    const saved = saveEntry([
      { accountId: bob.wallet.id, amount: -100 },
      { accountId: alice.category.id, amount: 100 },
    ]);

    await expect(saved).rejects.toMatchObject(FOREIGN_KEY_VIOLATION);
  });

  it('deletes the entries and lines of a deleted user', async () => {
    await createTransaction(ctx.app, alice.headers, alice.wallet.id);

    await ctx.app.db.delete(users).where(eq(users.id, alice.id));

    expect(await ctx.app.db.select().from(journalEntries)).toHaveLength(0);
    expect(await ctx.app.db.select().from(entryLines)).toHaveLength(0);
  });
});

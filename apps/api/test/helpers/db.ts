import { eq, sql } from 'drizzle-orm';
import { onTestFinished } from 'vitest';
import { accounts, entryLines, journalEntries } from '@compta/db';

import type { TestApp } from './app.js';

/**
 * Makes every `operation` on `table` fail with a real database error until the current test
 * ends (via a Postgres trigger), to check that multi-step writes roll back as a whole.
 */
export async function failWritesTo(
  app: TestApp,
  table: 'accounts' | 'entry_lines',
  operation: 'INSERT' | 'UPDATE',
) {
  await app.db.execute(sql`
    CREATE OR REPLACE FUNCTION test_simulated_failure() RETURNS trigger LANGUAGE plpgsql
    AS $$ BEGIN RAISE EXCEPTION 'simulated failure'; END $$
  `);
  // identifiers can't be bound parameters; both come from the literal types above
  await app.db.execute(
    sql.raw(
      `CREATE TRIGGER test_simulated_failure BEFORE ${operation} ON ${table}
       FOR EACH ROW EXECUTE FUNCTION test_simulated_failure()`,
    ),
  );
  onTestFinished(async () => {
    await app.db.execute(sql`DROP FUNCTION test_simulated_failure() CASCADE`);
  });
}

export async function findEntry(app: TestApp, id: string) {
  const [entry] = await app.db.select().from(journalEntries).where(eq(journalEntries.id, id));
  return entry;
}

export async function findLines(app: TestApp, entryId: string) {
  return app.db
    .select({
      key: accounts.key,
      accountId: entryLines.accountId,
      activityId: entryLines.activityId,
      amount: entryLines.amount,
    })
    .from(entryLines)
    .innerJoin(accounts, eq(accounts.id, entryLines.accountId))
    .where(eq(entryLines.entryId, entryId))
    .orderBy(sql`${accounts.key} NULLS FIRST`);
}

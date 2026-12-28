import { eq, sql } from 'drizzle-orm';
import { accounts, entryLines } from '@compta/db';

import type { Account, Database } from '@compta/db';

/** The lines on accounts of one purpose, to join to their entries. */
export function linesOn<Alias extends string>(
  db: Database['db'],
  purpose: Account['purpose'],
  alias: Alias,
) {
  return db
    .select({
      lineId: entryLines.id,
      entryId: entryLines.entryId,
      accountId: entryLines.accountId,
      amount: entryLines.amount,
      name: accounts.name,
      isActive: accounts.isActive,
    })
    .from(entryLines)
    .innerJoin(accounts, eq(accounts.id, entryLines.accountId))
    .where(eq(accounts.purpose, purpose))
    .as(alias);
}

/** A debt starts on its own side, positive when it is owed to the user. Repayments are opposite. */
export const isRepaymentLine = sql<boolean>`(${entryLines.amount} > 0) = (${accounts.type} = 'liability')`;

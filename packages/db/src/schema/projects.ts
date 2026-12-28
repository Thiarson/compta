import { projectKinds } from '@compta/contracts';
import { sql } from 'drizzle-orm';
import {
  bigint,
  check,
  date,
  index,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import { users } from './users.js';

export const projects = pgTable(
  'projects',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    kind: text('kind', { enum: projectKinds }).notNull(),
    // to reach in total, or to set aside every month
    amount: bigint('amount', { mode: 'number' }).notNull(),
    targetDate: date('target_date'),
    finishedOn: date('finished_on'), // its money is no longer set aside
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index('projects_user_id_idx').on(table.userId),
    unique('projects_id_user_unique').on(table.id, table.userId),
    check('projects_kind_known', sql`${table.kind} IN ('target', 'monthly')`),
    check('projects_amount_positive', sql`${table.amount} > 0`),
    check('projects_date_fits_kind', sql`${table.kind} = 'target' OR ${table.targetDate} IS NULL`),
    check(
      'projects_finished_fits_kind',
      sql`${table.kind} = 'target' OR ${table.finishedOn} IS NULL`,
    ),
  ],
);

export type Project = typeof projects.$inferSelect;
export type NewProject = typeof projects.$inferInsert;

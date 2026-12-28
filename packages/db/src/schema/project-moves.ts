import { sql } from 'drizzle-orm';
import {
  bigint,
  check,
  date,
  foreignKey,
  index,
  pgTable,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { projects } from './projects.js';

/** Money set aside for a project, or taken back when negative. It stays in its wallet. */
export const projectMoves = pgTable(
  'project_moves',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id').notNull(),
    projectId: uuid('project_id').notNull(),
    amount: bigint('amount', { mode: 'number' }).notNull(),
    date: date('date').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('project_moves_project_id_idx').on(table.projectId),
    index('project_moves_user_id_idx').on(table.userId),
    check('project_moves_amount_not_zero', sql`${table.amount} <> 0`),
    foreignKey({
      name: 'project_moves_project_fk',
      columns: [table.projectId, table.userId],
      foreignColumns: [projects.id, projects.userId],
    }).onDelete('cascade'),
  ],
);

export type ProjectMove = typeof projectMoves.$inferSelect;
export type NewProjectMove = typeof projectMoves.$inferInsert;

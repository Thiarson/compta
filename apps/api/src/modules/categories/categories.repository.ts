import { accounts } from '@compta/db';
import { and, asc, eq, isNull, sql } from 'drizzle-orm';

import type { Database } from '@compta/db';
import type { CreateCategoryBody, TransactionType } from '@compta/contracts';

const categoryColumns = {
  id: accounts.id,
  name: sql<string>`${accounts.name}`,
  type: sql<TransactionType>`${accounts.type}`,
  isArchived: sql<boolean>`NOT ${accounts.isActive}`,
};

const isCategoryOf = (userId: string) =>
  and(eq(accounts.userId, userId), eq(accounts.purpose, 'category'), isNull(accounts.key));

const isActiveCategory = (id: string, userId: string) =>
  and(eq(accounts.id, id), eq(accounts.isActive, true), isCategoryOf(userId));

export function buildCategoriesRepository(db: Database['db']) {
  return {
    async getAllByUserId(userId: string) {
      return db
        .select(categoryColumns)
        .from(accounts)
        .where(isCategoryOf(userId))
        .orderBy(asc(accounts.createdAt), asc(accounts.id));
    },

    async create(userId: string, { name, type }: CreateCategoryBody) {
      const [category] = await db
        .insert(accounts)
        .values({ userId, name, type, purpose: 'category' })
        .returning(categoryColumns);

      return category;
    },

    async rename(id: string, userId: string, name: string) {
      const [category] = await db
        .update(accounts)
        .set({ name })
        .where(isActiveCategory(id, userId))
        .returning(categoryColumns);

      return category as typeof category | undefined;
    },

    async archive(id: string, userId: string) {
      const archived = await db
        .update(accounts)
        .set({ isActive: false, deletedAt: new Date() })
        .where(isActiveCategory(id, userId))
        .returning({ id: accounts.id });

      return archived.length > 0;
    },
  };
}

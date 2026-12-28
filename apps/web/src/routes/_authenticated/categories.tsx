import { createFileRoute } from '@tanstack/react-router';

import { CategoriesPage } from '@/pages/Categories';

export const Route = createFileRoute('/_authenticated/categories')({
  component: CategoriesPage,
});

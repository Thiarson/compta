import { useState } from 'react';
import { PlusIcon } from 'lucide-react';

import { LoadError } from '@/components/errors/load-error';
import { AppSidebar } from '@/components/layout/app-sidebar';
import { PageHeader } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar';
import { Skeleton } from '@/components/ui/skeleton';
import { useCategories, type Category } from '@/features/category/category.hooks';
import { ArchiveCategoryDialog } from '@/features/category/components/archive-category-dialog';
import { CategoryDialog } from '@/features/category/components/category-dialog';
import { CategoryList } from '@/features/category/components/category-list';
import { StarterSets } from '@/features/category/components/starter-sets';
import { useFormDialog } from '@/hooks/use-form-dialog';
import { m } from '@/paraglide/messages';

const lists = [
  { type: 'expense', title: m.categories_expense },
  { type: 'income', title: m.categories_income },
] as const;

export function CategoriesPage() {
  const { data: categories, isPending, isError, refetch } = useCategories();
  const formDialog = useFormDialog<Category>();
  const [archiveTarget, setArchiveTarget] = useState<Category | null>(null);

  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset>
        <h1 className="sr-only">{m.categories()}</h1>
        <PageHeader title={m.categories()}>
          <Button size="sm" onClick={() => formDialog.show()}>
            <PlusIcon />
            {m.category_add()}
          </Button>
        </PageHeader>
        <div className="@container flex flex-1 flex-col gap-4 p-4 pt-0">
          {isPending ? (
            <Skeleton className="h-40 rounded-xl" />
          ) : isError ? (
            <LoadError onRetry={refetch} />
          ) : (
            <>
              <div className="grid items-start gap-4 @2xl:grid-cols-2">
                {lists.map(({ type, title }) => (
                  <CategoryList
                    key={type}
                    title={title()}
                    categories={categories.filter(
                      (category) => category.type === type && !category.isArchived,
                    )}
                    onEdit={formDialog.show}
                    onArchive={setArchiveTarget}
                  />
                ))}
              </div>
              <StarterSets categories={categories} />
            </>
          )}
        </div>
      </SidebarInset>

      <CategoryDialog
        key={`form-${formDialog.key}`}
        category={formDialog.item}
        open={formDialog.open}
        onOpenChange={formDialog.setOpen}
      />
      <ArchiveCategoryDialog
        key={archiveTarget?.id}
        category={archiveTarget}
        onClose={() => setArchiveTarget(null)}
      />
    </SidebarProvider>
  );
}

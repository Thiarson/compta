import { useState } from 'react';
import { ArchiveIcon } from 'lucide-react';

import { EditableRow } from '@/components/editable-row';
import { LoadError } from '@/components/errors/load-error';
import { PageSkeleton } from '@/components/page-skeleton';
import { Section } from '@/components/section';
import { SettingsIntro } from '@/components/settings-intro';
import { useCategories, type Category } from '@/features/category/category.hooks';
import { ArchiveCategoryDialog } from '@/features/category/components/archive-category-dialog';
import { CategoryDialog } from '@/features/category/components/category-dialog';
import { StarterSets } from '@/features/category/components/starter-sets';
import { useFormDialog } from '@/hooks/use-form-dialog';
import { m } from '@/paraglide/messages';

const lists = [
  { type: 'expense', title: m.expenses },
  { type: 'income', title: m.income },
] as const;

export function CategorySettings() {
  const { data: categories, isPending, isError, refetch } = useCategories();
  const formDialog = useFormDialog<Category>();
  const [archiveTarget, setArchiveTarget] = useState<Category | null>(null);

  if (isPending) return <PageSkeleton />;
  if (isError) return <LoadError onRetry={refetch} />;

  return (
    <>
      <SettingsIntro
        text={m.categories_description()}
        actionLabel={m.category_add()}
        onAction={() => formDialog.show()}
      />
      <div className="flex flex-wrap items-start gap-5 md:gap-6">
        {lists.map(({ type, title }) => {
          const listed = categories.filter(
            (category) => category.type === type && !category.isArchived,
          );
          return (
            <div key={type} className="min-w-0 flex-[1_1_min(360px,100%)]">
              <Section title={title()}>
                {listed.length > 0 ? (
                  <ul aria-label={title()}>
                    {listed.map((category) => (
                      <EditableRow
                        key={category.id}
                        name={category.name}
                        editLabel={m.category_edit_named({ name: category.name })}
                        onEdit={() => formDialog.show(category)}
                        removal={{
                          label: m.category_archive_named({ name: category.name }),
                          icon: ArchiveIcon,
                          onClick: () => setArchiveTarget(category),
                        }}
                      />
                    ))}
                  </ul>
                ) : (
                  <p className="text-muted-foreground">{m.categories_empty()}</p>
                )}
              </Section>
            </div>
          );
        })}
      </div>
      <StarterSets categories={categories} />

      <CategoryDialog
        key={`form-${formDialog.key}`}
        category={formDialog.item}
        open={formDialog.open}
        onOpenChange={formDialog.setOpen}
      />
      <ArchiveCategoryDialog
        key={`archive-${archiveTarget?.id}`}
        category={archiveTarget}
        onClose={() => setArchiveTarget(null)}
      />
    </>
  );
}

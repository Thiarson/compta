import { ArchiveIcon, PencilIcon } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { m } from '@/paraglide/messages';

import type { Category } from '@/features/category/category.hooks';

export function CategoryList({
  title,
  categories,
  onEdit,
  onArchive,
}: {
  title: string;
  categories: Category[];
  onEdit: (category: Category) => void;
  onArchive: (category: Category) => void;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle level={2}>{title}</CardTitle>
      </CardHeader>
      <CardContent>
        {categories.length > 0 ? (
          <ul aria-label={title} className="divide-y">
            {categories.map((category) => (
              <li key={category.id} className="flex items-center gap-1 py-1.5">
                <span className="min-w-0 flex-1 truncate">{category.name}</span>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="text-muted-foreground"
                  aria-label={m.category_edit_named({ name: category.name })}
                  onClick={() => onEdit(category)}
                >
                  <PencilIcon />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="text-muted-foreground"
                  aria-label={m.category_archive_named({ name: category.name })}
                  onClick={() => onArchive(category)}
                >
                  <ArchiveIcon />
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted-foreground">{m.categories_empty()}</p>
        )}
      </CardContent>
    </Card>
  );
}

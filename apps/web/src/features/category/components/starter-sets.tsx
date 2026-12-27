import { PlusIcon } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useCreateCategories, type Category } from '@/features/category/category.hooks';
import { missingCategories, starterSets } from '@/features/category/starter-sets';
import { toastApiError } from '@/lib/api-error';
import { m } from '@/paraglide/messages';

export function StarterSets({ categories }: { categories: Category[] }) {
  const { mutate, isPending } = useCreateCategories();
  const sets = starterSets
    .map((set) => ({ name: set.name(), missing: missingCategories(set, categories) }))
    .filter(({ missing }) => missing.length > 0);

  if (sets.length === 0) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle level={2}>{m.starter_sets()}</CardTitle>
        <CardDescription>{m.starter_sets_description()}</CardDescription>
      </CardHeader>
      <CardContent>
        <ul aria-label={m.starter_sets()} className="divide-y">
          {sets.map(({ name, missing }) => (
            <li key={name} className="flex items-center gap-4 py-2">
              <div className="min-w-0 flex-1">
                <p className="font-medium">{name}</p>
                <p className="text-muted-foreground">
                  {missing.map((category) => category.name).join(', ')}
                </p>
              </div>
              <Button
                variant="outline"
                size="icon-sm"
                aria-label={m.starter_set_add({ name })}
                disabled={isPending}
                onClick={() => mutate(missing, { onError: toastApiError })}
              >
                <PlusIcon />
              </Button>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

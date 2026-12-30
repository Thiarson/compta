import { PlusIcon } from 'lucide-react';

import { Section } from '@/components/section';
import { Button } from '@/components/ui/button';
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
    <Section title={m.starter_sets()}>
      <p className="text-muted-foreground">{m.starter_sets_description()}</p>
      <ul aria-label={m.starter_sets()}>
        {sets.map(({ name, missing }) => (
          <li key={name} className="flex items-center gap-4 border-b py-[11px] last:border-0">
            <div className="min-w-0 flex-1">
              <p className="font-medium">{name}</p>
              <p className="text-sm text-muted-foreground">
                {missing.map((category) => category.name).join(', ')}
              </p>
            </div>
            <Button
              variant="outline"
              size="icon"
              aria-label={m.starter_set_add({ name })}
              disabled={isPending}
              onClick={() => mutate(missing, { onError: toastApiError })}
            >
              <PlusIcon />
            </Button>
          </li>
        ))}
      </ul>
    </Section>
  );
}

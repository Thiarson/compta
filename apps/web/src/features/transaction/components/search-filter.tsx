import { SearchIcon, XIcon } from 'lucide-react';

import { useAppActions } from '@/components/layout/app-actions';
import { Button } from '@/components/ui/button';
import { m } from '@/paraglide/messages';

export function SearchFilter({ query, onRemove }: { query: string; onRemove: () => void }) {
  const { openSearch } = useAppActions();

  return (
    <div className="flex max-w-full min-w-0 rounded-lg border border-primary bg-accent text-accent-foreground">
      <Button
        variant="ghost"
        className="min-w-0 shrink rounded-r-none pr-2 hover:bg-primary/10"
        aria-label={m.search_edit({ query })}
        onClick={() => openSearch(query)}
      >
        <SearchIcon />
        <span className="truncate">{query}</span>
      </Button>
      <Button
        variant="ghost"
        size="icon"
        className="rounded-l-none hover:bg-primary/10"
        aria-label={m.search_remove()}
        onClick={onRemove}
      >
        <XIcon />
      </Button>
    </div>
  );
}

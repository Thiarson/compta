import { PlusIcon, SearchIcon } from 'lucide-react';

import { PageHeader } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import { m } from '@/paraglide/messages';

const shortcutLabel = navigator.userAgent.includes('Mac') ? '⌘K' : 'Ctrl K';

export function DashboardHeader({
  showActions,
  onSearch,
  onAddTransaction,
}: {
  showActions: boolean;
  onSearch: () => void;
  onAddTransaction: () => void;
}) {
  return (
    <PageHeader title={m.dashboard()}>
      {showActions && (
        <>
          <Button size="sm" variant="outline" onClick={onSearch}>
            <SearchIcon />
            <span className="sr-only sm:not-sr-only">{m.search()}</span>
            <kbd
              aria-hidden="true"
              className="hidden font-sans text-xs text-muted-foreground md:inline"
            >
              {shortcutLabel}
            </kbd>
          </Button>
          <Button size="sm" onClick={onAddTransaction}>
            <PlusIcon />
            {m.transaction_add()}
          </Button>
        </>
      )}
    </PageHeader>
  );
}

import { PlusIcon, SearchIcon } from 'lucide-react';

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
} from '@/components/ui/breadcrumb';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { SidebarTrigger } from '@/components/ui/sidebar';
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
    <header className="flex h-16 shrink-0 items-center gap-2 transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-12">
      <div className="flex flex-1 items-center gap-2 px-4">
        <SidebarTrigger className="-ml-1" />
        <Separator orientation="vertical" className="mr-2 data-[orientation=vertical]:h-4" />
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbPage>{m.dashboard()}</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
        {showActions && (
          <div className="ml-auto flex items-center gap-2">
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
          </div>
        )}
      </div>
    </header>
  );
}

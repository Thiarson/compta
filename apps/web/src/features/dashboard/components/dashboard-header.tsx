import { DownloadIcon, PlusIcon } from 'lucide-react';

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
} from '@/components/ui/breadcrumb';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { useExportTransactions } from '@/features/transaction/hooks/use-export-transactions';

export function DashboardHeader({
  showActions,
  onAddTransaction,
}: {
  showActions: boolean;
  onAddTransaction: () => void;
}) {
  const { handleExport, isExporting } = useExportTransactions();

  return (
    <header className="flex h-16 shrink-0 items-center gap-2 transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-12">
      <div className="flex flex-1 items-center gap-2 px-4">
        <SidebarTrigger className="-ml-1" />
        <Separator orientation="vertical" className="mr-2 data-[orientation=vertical]:h-4" />
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbPage>Dashboard</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
        {showActions && (
          <div className="ml-auto flex items-center gap-2">
            <Button size="sm" variant="outline" disabled={isExporting} onClick={handleExport}>
              <DownloadIcon />
              Export
            </Button>
            <Button size="sm" onClick={onAddTransaction}>
              <PlusIcon />
              Add transaction
            </Button>
          </div>
        )}
      </div>
    </header>
  );
}

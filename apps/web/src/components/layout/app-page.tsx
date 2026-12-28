import { AppSidebar } from '@/components/layout/app-sidebar';
import { PageHeader } from '@/components/layout/page-header';
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar';

import type { ReactNode } from 'react';

// Shell of the pages that cover every account.
export function AppPage({
  title,
  action,
  calendar,
  children,
}: {
  title: string;
  action: ReactNode;
  // replaces the calendar of the sidebar
  calendar?: ReactNode;
  children: ReactNode;
}) {
  return (
    <SidebarProvider>
      <AppSidebar calendar={calendar} />
      <SidebarInset>
        <h1 className="sr-only">{title}</h1>
        <PageHeader title={title}>{action}</PageHeader>
        <div className="@container flex flex-1 flex-col gap-4 p-4 pt-0">{children}</div>
      </SidebarInset>
    </SidebarProvider>
  );
}

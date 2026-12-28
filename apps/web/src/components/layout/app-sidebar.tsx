import { AccountSwitcher } from '@/features/account/components/account-switcher';
import { NavMain } from '@/components/layout/nav-main';
import { NavUser } from '@/components/layout/nav-user';
import { SidebarCalendar } from '@/components/layout/sidebar-calendar';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarRail,
  SidebarSeparator,
} from '@/components/ui/sidebar';
import {
  CalendarClockIcon,
  HandCoinsIcon,
  LayersIcon,
  LayoutDashboardIcon,
  PiggyBankIcon,
  TagsIcon,
  WalletIcon,
} from 'lucide-react';
import { m } from '@/paraglide/messages';

import type { ReactNode } from 'react';

export function AppSidebar({ calendar = <SidebarCalendar /> }: { calendar?: ReactNode }) {
  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <AccountSwitcher />
      </SidebarHeader>
      <SidebarContent>
        <NavMain
          items={[
            { title: m.dashboard(), url: '/', icon: <LayoutDashboardIcon /> },
            { title: m.upcoming(), url: '/upcoming', icon: <CalendarClockIcon /> },
            { title: m.debts(), url: '/debts', icon: <HandCoinsIcon /> },
            { title: m.budget(), url: '/budget', icon: <WalletIcon /> },
            { title: m.projects(), url: '/projects', icon: <PiggyBankIcon /> },
            { title: m.categories(), url: '/categories', icon: <TagsIcon /> },
            { title: m.activities(), url: '/activities', icon: <LayersIcon /> },
          ]}
        />
      </SidebarContent>
      <SidebarFooter>
        <SidebarGroup className="group-data-[collapsible=icon]:hidden">
          <SidebarGroupContent>{calendar}</SidebarGroupContent>
        </SidebarGroup>
        <SidebarSeparator className="group-data-[collapsible=icon]:hidden" />
        <NavUser />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}

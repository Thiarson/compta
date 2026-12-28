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
import { LayersIcon, LayoutDashboardIcon, TagsIcon } from 'lucide-react';
import { m } from '@/paraglide/messages';

export function AppSidebar() {
  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <AccountSwitcher />
      </SidebarHeader>
      <SidebarContent>
        <NavMain
          items={[
            { title: m.dashboard(), url: '/', icon: <LayoutDashboardIcon /> },
            { title: m.categories(), url: '/categories', icon: <TagsIcon /> },
            { title: m.activities(), url: '/activities', icon: <LayersIcon /> },
          ]}
        />
      </SidebarContent>
      <SidebarFooter>
        <SidebarGroup className="group-data-[collapsible=icon]:hidden">
          <SidebarGroupContent>
            <SidebarCalendar />
          </SidebarGroupContent>
        </SidebarGroup>
        <SidebarSeparator className="group-data-[collapsible=icon]:hidden" />
        <NavUser />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}

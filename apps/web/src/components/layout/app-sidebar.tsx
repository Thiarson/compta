import * as React from 'react';
import { endOfYear, max } from 'date-fns';

import { AccountSwitcher } from '@/features/account/components/account-switcher';
import { NavMain } from '@/components/layout/nav-main';
import { NavUser } from '@/components/layout/nav-user';
import { Calendar } from '@/components/ui/calendar';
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
import { LayoutDashboardIcon } from 'lucide-react';
import { m } from '@/paraglide/messages';

export function AppSidebar({
  selectedDate,
  onSelectDate,
  ...props
}: React.ComponentProps<typeof Sidebar> & {
  selectedDate: Date;
  onSelectDate: (date: Date) => void;
}) {
  // The month on screen: browsed freely, but follows the selected date whenever that changes.
  const [month, setMonth] = React.useState(selectedDate);
  const [followedDate, setFollowedDate] = React.useState(selectedDate);
  if (followedDate !== selectedDate) {
    setFollowedDate(selectedDate);
    setMonth(selectedDate);
  }

  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader>
        <AccountSwitcher />
      </SidebarHeader>
      <SidebarContent>
        <NavMain
          items={[
            { title: m.dashboard(), url: '/', icon: <LayoutDashboardIcon />, isActive: true },
          ]}
        />
      </SidebarContent>
      <SidebarFooter>
        <SidebarGroup className="group-data-[collapsible=icon]:hidden">
          <SidebarGroupContent>
            <Calendar
              mode="single"
              required
              captionLayout="dropdown"
              // by default it stops at this year, which the period arrows can leave
              endMonth={endOfYear(max([new Date(), selectedDate]))}
              month={month}
              onMonthChange={setMonth}
              selected={selectedDate}
              onSelect={onSelectDate}
              className="w-full p-0"
            />
          </SidebarGroupContent>
        </SidebarGroup>
        <SidebarSeparator className="group-data-[collapsible=icon]:hidden" />
        <NavUser />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}

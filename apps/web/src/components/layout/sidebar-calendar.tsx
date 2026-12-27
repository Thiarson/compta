import { useState } from 'react';
import { endOfYear, max } from 'date-fns';

import { Calendar } from '@/components/ui/calendar';
import { useDashboardPeriod } from '@/features/dashboard/hooks/use-dashboard-period';

export function SidebarCalendar() {
  const { selectedDate, selectDay } = useDashboardPeriod();
  // The month on screen: browsed freely, but follows the selected date whenever that changes.
  const [month, setMonth] = useState(selectedDate);
  const [followedDate, setFollowedDate] = useState(selectedDate);
  if (followedDate !== selectedDate) {
    setFollowedDate(selectedDate);
    setMonth(selectedDate);
  }

  return (
    <Calendar
      mode="single"
      required
      captionLayout="dropdown"
      // by default it stops at this year, which the period arrows can leave
      endMonth={endOfYear(max([new Date(), selectedDate]))}
      month={month}
      onMonthChange={setMonth}
      selected={selectedDate}
      onSelect={selectDay}
      className="w-full p-0"
    />
  );
}

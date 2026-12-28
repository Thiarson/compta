import { useMemo } from 'react';
import { useNavigate, useParams, useSearch } from '@tanstack/react-router';

import { shiftDate } from '@/features/transaction/transaction.utils';
import { fromIsoDate, toIsoDate } from '@/lib/utils';

import type { DashboardSearch } from '@/features/dashboard/dashboard.search';
import type { Period } from '@/features/transaction/transaction.utils';

// Kept in the URL, so the sidebar calendar can open a day from any page.
export function useDashboardPeriod() {
  const { date, period = 'month' } = useSearch({ strict: false });
  const { accountId } = useParams({ strict: false });
  const navigate = useNavigate();
  const selectedDate = useMemo(() => (date ? fromIsoDate(date) : new Date()), [date]);

  function show(search: DashboardSearch) {
    if (accountId) {
      navigate({ to: '/accounts/$accountId', params: { accountId }, search, replace: true });
    } else {
      navigate({ to: '/', search });
    }
  }

  return {
    selectedDate,
    period,
    selectDay: (day: Date) => show({ date: toIsoDate(day), period: 'day' }),
    openPeriod: (start: Date, next: Period) => show({ date: toIsoDate(start), period: next }),
    setPeriod: (next: Period) => show({ date, period: next }),
    // Only reachable from the arrows, which "All time" doesn't have.
    stepPeriod: (step: 1 | -1) => {
      if (period !== 'all')
        show({ date: toIsoDate(shiftDate(selectedDate, period, step)), period });
    },
    goToCurrentPeriod: () => show({ period }),
  };
}

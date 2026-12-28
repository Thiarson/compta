import { differenceInCalendarMonths, startOfMonth, subMonths } from 'date-fns';

import { toIsoPeriod } from '@/features/transaction/transaction.utils';
import { fromIsoDate } from '@/lib/utils';

import type { Project } from '@/features/project/project.hooks';

const HISTORY_MONTHS = 6;

// Without a month, everything set aside so far.
export const savedOf = ({ moves }: Project, month = '') =>
  moves
    .filter(({ date }) => date.startsWith(month))
    .reduce((total, { amount }) => total + amount, 0);

// A finished project's money is no longer set aside.
export const totalSetAside = (projects: Project[]) =>
  projects
    .filter(({ finishedOn }) => finishedOn === null)
    .reduce((total, project) => total + savedOf(project), 0);

export const isReached = (project: Project) =>
  project.kind === 'target' && savedOf(project) >= project.amount;

export const leftThisMonth = (project: Project, today: Date) =>
  Math.max(0, project.amount - savedOf(project, toIsoPeriod('month', today)));

// To set aside each month to reach the amount in time.
export function monthlyPace(project: Project, targetDate: string, today: Date) {
  const months = Math.max(1, differenceInCalendarMonths(fromIsoDate(targetDate), today));
  return Math.ceil((project.amount - savedOf(project)) / months);
}

// Oldest first, the current month last.
export function monthlyHistory(project: Project, today: Date) {
  return Array.from({ length: HISTORY_MONTHS }, (_, i) => {
    const month = subMonths(startOfMonth(today), HISTORY_MONTHS - 1 - i);
    return { month, amount: savedOf(project, toIsoPeriod('month', month)) };
  });
}

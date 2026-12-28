import { isReached, leftThisMonth, monthlyPace } from '@/features/project/project.utils';
import { shortDate } from '@/features/scheduled-payment/scheduled-payment.utils';
import { formatCurrency, toIsoDate } from '@/lib/utils';
import { m } from '@/paraglide/messages';

import type { Project } from '@/features/project/project.hooks';

export function ProjectStatus({ project }: { project: Project }) {
  const { kind, targetDate } = project;
  const today = new Date();
  const amount = formatCurrency(project.amount);

  if (kind === 'monthly') {
    const left = leftThisMonth(project, today);
    return left === 0
      ? m.project_month_done({ amount })
      : m.project_month_left({ left: formatCurrency(left), amount });
  }

  if (isReached(project)) return m.project_reached();
  if (!targetDate) return m.project_no_date();

  const date = shortDate(targetDate);
  if (targetDate < toIsoDate(today)) {
    return <span className="text-destructive">{m.project_late({ date })}</span>;
  }
  return m.project_pace({ amount: formatCurrency(monthlyPace(project, targetDate, today)), date });
}

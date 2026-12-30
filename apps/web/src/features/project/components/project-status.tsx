import { AlertText } from '@/components/alert-text';
import { isReached, leftThisMonth, monthlyPace, savedOf } from '@/features/project/project.utils';
import { toIsoPeriod } from '@/features/transaction/transaction.utils';
import { formatDate, formatNearMonth } from '@/lib/dates';
import { formatCurrency, fromIsoDate, toIsoDate } from '@/lib/utils';
import { m } from '@/paraglide/messages';

import type { Project } from '@/features/project/project.hooks';

export function ProjectStatus({ project, month }: { project: Project; month: string }) {
  const { kind, targetDate } = project;
  const today = new Date();

  if (kind === 'monthly') {
    const currentMonth = toIsoPeriod('month', today);
    if (month !== currentMonth) {
      const saved = Math.max(0, savedOf(project, month));
      const name = formatNearMonth(fromIsoDate(`${month}-01`));
      const toSave = project.amount - saved;
      if (month > currentMonth && toSave > 0) {
        return m.project_month_to_save({ amount: formatCurrency(toSave), month: name });
      }
      return saved > 0
        ? m.project_month_saved({ amount: formatCurrency(saved), month: name })
        : m.project_month_none({ month: name });
    }

    const left = leftThisMonth(project, today);
    return left === 0
      ? m.project_month_done()
      : m.project_month_left({
          left: formatCurrency(left),
          amount: formatCurrency(project.amount),
        });
  }

  if (isReached(project)) return m.project_reached();
  if (!targetDate) return m.project_no_date();
  if (targetDate < toIsoDate(today)) {
    return <AlertText>{m.project_late({ date: formatDate(targetDate) })}</AlertText>;
  }
  return m.project_pace({
    amount: formatCurrency(monthlyPace(project, targetDate, today)),
    date: formatNearMonth(fromIsoDate(targetDate)),
  });
}

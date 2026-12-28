import { monthlyHistory } from '@/features/project/project.utils';
import { formatCurrency } from '@/lib/utils';
import { m } from '@/paraglide/messages';
import { getLocale } from '@/paraglide/runtime';

import type { Project } from '@/features/project/project.hooks';

const monthFormatter = new Intl.DateTimeFormat(getLocale(), { month: 'short' });

export function MonthlyHistory({ project }: { project: Project }) {
  const history = monthlyHistory(project, new Date());
  const highest = Math.max(1, ...history.map(({ amount }) => amount));

  return (
    <ul aria-label={m.project_history()} className="flex gap-2">
      {history.map(({ month, amount }) => (
        <li
          key={month.getTime()}
          title={formatCurrency(amount)}
          className="flex flex-1 flex-col gap-1"
        >
          <span aria-hidden="true" className="flex h-10 items-end rounded-sm bg-muted">
            <span
              className="w-full rounded-sm bg-primary"
              // more may have been taken back than added
              style={{ height: `${(Math.max(0, amount) / highest) * 100}%` }}
            />
          </span>
          <span className="text-center text-xs text-muted-foreground">
            {monthFormatter.format(month)}
          </span>
          <span className="sr-only">{formatCurrency(amount)}</span>
        </li>
      ))}
    </ul>
  );
}

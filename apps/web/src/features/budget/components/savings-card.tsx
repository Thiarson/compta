import { Link } from '@tanstack/react-router';

import { Card } from '@/components/ui/card';
import { ProgressBar } from '@/components/ui/progress-bar';
import { formatCurrency } from '@/lib/utils';
import { m } from '@/paraglide/messages';

export function SavingsCard({ saved, planned }: { saved: number; planned: number }) {
  if (planned === 0) return null;

  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-sm font-medium text-muted-foreground">{m.budget_savings()}</h2>
      <Card className="gap-1.5 p-3 tabular-nums">
        <ProgressBar label={m.budget_savings_progress()} value={saved} max={planned} />
        <p className="flex justify-between gap-2 text-xs text-muted-foreground">
          {m.budget_spent_of({ spent: formatCurrency(saved), limit: formatCurrency(planned) })}
          <Link to="/projects" className="underline underline-offset-4">
            {m.budget_open_projects()}
          </Link>
        </p>
      </Card>
    </section>
  );
}

import { Trash2Icon } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { shortDate } from '@/features/scheduled-payment/scheduled-payment.utils';
import { formatCurrency } from '@/lib/utils';
import { m } from '@/paraglide/messages';

import type { Project } from '@/features/project/project.hooks';

export function FinishedProjects({
  projects,
  onDelete,
}: {
  projects: Project[];
  onDelete: (project: Project) => void;
}) {
  if (projects.length === 0) return null;

  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-sm font-medium text-muted-foreground">{m.projects_finished()}</h2>
      <Card className="py-0">
        <ul aria-label={m.projects_finished()} className="divide-y">
          {projects.map((project) => (
            <li key={project.id} className="flex items-center gap-2 p-3">
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{project.name}</p>
                <p className="text-xs text-muted-foreground">
                  {project.finishedOn && shortDate(project.finishedOn)}
                </p>
              </div>
              <span className="font-medium tabular-nums">{formatCurrency(project.amount)}</span>
              <Button
                variant="ghost"
                size="icon-sm"
                className="text-muted-foreground hover:text-destructive"
                aria-label={m.project_delete_named({ name: project.name })}
                onClick={() => onDelete(project)}
              >
                <Trash2Icon />
              </Button>
            </li>
          ))}
        </ul>
      </Card>
    </section>
  );
}

import { Trash2Icon } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { formatDate } from '@/lib/dates';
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
    <section aria-label={m.projects_finished()} className="pt-4">
      <h3 className="text-lg font-semibold">{m.projects_finished()}</h3>
      <ul aria-label={m.projects_finished()}>
        {projects.map((project) => (
          <li key={project.id} className="flex items-center gap-2 border-b py-2 last:border-0">
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">{project.name}</p>
              <p className="text-sm text-muted-foreground">
                {project.finishedOn && formatDate(project.finishedOn)}
              </p>
            </div>
            <span className="tabular-nums">{formatCurrency(project.amount)}</span>
            <Button
              variant="ghost"
              size="icon"
              className="text-muted-foreground hover:text-destructive"
              aria-label={m.project_delete_named({ name: project.name })}
              onClick={() => onDelete(project)}
            >
              <Trash2Icon />
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}

import { EllipsisIcon } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { ProgressBar } from '@/components/ui/progress-bar';
import { MonthlyHistory } from '@/features/project/components/monthly-history';
import { ProjectStatus } from '@/features/project/components/project-status';
import { isReached, savedOf } from '@/features/project/project.utils';
import { formatCurrency } from '@/lib/utils';
import { m } from '@/paraglide/messages';

import type { Project } from '@/features/project/project.hooks';

export function ProjectCard({
  project,
  onMove,
  onShowMoves,
  onFinish,
  onEdit,
  onDelete,
}: {
  project: Project;
  onMove: (project: Project) => void;
  onShowMoves: (project: Project) => void;
  onFinish: (project: Project) => void;
  onEdit: (project: Project) => void;
  onDelete: (project: Project) => void;
}) {
  const { name, kind, amount } = project;
  const saved = savedOf(project);

  return (
    <Card>
      <CardHeader className="flex items-center justify-between gap-2">
        <CardTitle level={2} className="min-w-0 truncate">
          {name}
        </CardTitle>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={<Button variant="ghost" size="icon-sm" aria-label={m.project_more({ name })} />}
          >
            <EllipsisIcon />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-fit">
            <DropdownMenuItem onClick={() => onEdit(project)}>{m.edit()}</DropdownMenuItem>
            {kind === 'target' && (
              <DropdownMenuItem onClick={() => onFinish(project)}>
                {m.project_finish()}
              </DropdownMenuItem>
            )}
            <DropdownMenuItem variant="destructive" onClick={() => onDelete(project)}>
              {m.delete()}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-2 tabular-nums">
        <p>
          <span className="font-heading text-xl font-semibold">{formatCurrency(saved)}</span>
          {kind === 'target' && (
            <span className="text-muted-foreground">
              {' '}
              {m.project_saved_of({ amount: formatCurrency(amount) })}
            </span>
          )}
        </p>
        {kind === 'target' && (
          <ProgressBar label={m.project_saved_for({ name })} value={saved} max={amount} />
        )}
        <p className="text-muted-foreground">
          <ProjectStatus project={project} />
        </p>
        {kind === 'monthly' && <MonthlyHistory project={project} />}
      </CardContent>
      <CardFooter className="flex-wrap justify-end gap-2">
        <Button
          size="sm"
          variant="ghost"
          className="mr-auto"
          aria-label={m.project_moves_named({ name })}
          onClick={() => onShowMoves(project)}
        >
          {m.project_moves_open()}
        </Button>
        <Button
          size="sm"
          variant="outline"
          aria-label={m.project_move_named({ name })}
          onClick={() => onMove(project)}
        >
          {m.project_move_open()}
        </Button>
        {isReached(project) && (
          <Button
            size="sm"
            aria-label={m.project_finish_named({ name })}
            onClick={() => onFinish(project)}
          >
            {m.project_finish()}
          </Button>
        )}
      </CardFooter>
    </Card>
  );
}

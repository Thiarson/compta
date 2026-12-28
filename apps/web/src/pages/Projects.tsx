import { useState } from 'react';
import { PlusIcon } from 'lucide-react';

import { EmptyState } from '@/components/empty-state';
import { LoadError } from '@/components/errors/load-error';
import { AppPage } from '@/components/layout/app-page';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DotCalendar } from '@/components/ui/dot-calendar';
import { Skeleton } from '@/components/ui/skeleton';
import { DeleteProjectDialog } from '@/features/project/components/delete-project-dialog';
import { FinishProjectDialog } from '@/features/project/components/finish-project-dialog';
import { FinishedProjects } from '@/features/project/components/finished-projects';
import { MoveMoneyDialog } from '@/features/project/components/move-money-dialog';
import { ProjectCard } from '@/features/project/components/project-card';
import { ProjectDialog } from '@/features/project/components/project-dialog';
import { ProjectMovesSheet } from '@/features/project/components/project-moves-sheet';
import { useProjectsPage } from '@/features/project/hooks/use-projects-page';
import { isReached, savedOf } from '@/features/project/project.utils';
import { FigureCard } from '@/features/scheduled-payment/components/figure-card';
import { useFormDialog } from '@/hooks/use-form-dialog';
import { useIsMobile } from '@/hooks/use-mobile';
import { cn, formatCurrency, toIsoDate } from '@/lib/utils';
import { m } from '@/paraglide/messages';

import type { Project } from '@/features/project/project.hooks';

export function ProjectsPage() {
  const { isPending, isError, retry, projects, accounts, categories, balance } = useProjectsPage();
  const [selectedDay, setSelectedDay] = useState<string>();
  const formDialog = useFormDialog<Project>();
  const moveDialog = useFormDialog<Project>();
  const finishDialog = useFormDialog<Project>();
  const movesSheet = useFormDialog<Project>();
  const [deleteTarget, setDeleteTarget] = useState<Project | null>(null);
  const isMobile = useIsMobile();

  const isoToday = toIsoDate(new Date());
  const openProjects = projects.filter(({ finishedOn }) => finishedOn === null);
  const finishedProjects = projects.filter(({ finishedOn }) => finishedOn !== null);
  const setAside = openProjects.reduce((total, project) => total + savedOf(project), 0);
  const free = balance - setAside;
  const listedProjects = selectedDay
    ? openProjects.filter(({ targetDate }) => targetDate === selectedDay)
    : openProjects;
  // the list is refetched while the sheet is open
  const shownProject = projects.find(({ id }) => id === movesSheet.item?.id);

  const calendar = (
    <DotCalendar
      dots={openProjects.flatMap((project) =>
        project.targetDate
          ? {
              date: project.targetDate,
              isLate: project.targetDate < isoToday && !isReached(project),
              label: m.project_target({ name: project.name }),
            }
          : [],
      )}
      selected={selectedDay}
      onSelect={setSelectedDay}
    />
  );

  return (
    <AppPage
      title={m.projects()}
      // on a phone the sidebar is closed, which would hide the dots
      calendar={isMobile ? undefined : calendar}
      action={
        projects.length > 0 && (
          <Button size="sm" onClick={() => formDialog.show()}>
            <PlusIcon />
            {m.project_add()}
          </Button>
        )
      }
    >
      {isPending ? (
        <Skeleton className="h-40 rounded-xl" />
      ) : isError ? (
        <LoadError onRetry={retry} />
      ) : projects.length === 0 ? (
        <EmptyState
          title={m.projects_empty()}
          description={m.projects_empty_description()}
          actionLabel={m.project_add()}
          onAction={() => formDialog.show()}
        />
      ) : (
        <>
          <dl className="grid gap-4 @lg:grid-cols-2">
            <FigureCard label={m.project_set_aside()}>{formatCurrency(setAside)}</FigureCard>
            <FigureCard label={m.project_free()}>
              <span className={cn(free < 0 && 'text-destructive')}>{formatCurrency(free)}</span>
            </FigureCard>
          </dl>
          {free < 0 && <p className="text-destructive">{m.project_free_negative()}</p>}
          {isMobile && <Card className="px-4">{calendar}</Card>}
          {listedProjects.length > 0 ? (
            <div className="grid gap-4 @xl:grid-cols-2 @4xl:grid-cols-3">
              {listedProjects.map((project) => (
                <ProjectCard
                  key={project.id}
                  project={project}
                  onMove={moveDialog.show}
                  onShowMoves={movesSheet.show}
                  onFinish={finishDialog.show}
                  onEdit={formDialog.show}
                  onDelete={setDeleteTarget}
                />
              ))}
            </div>
          ) : (
            selectedDay && <p className="text-muted-foreground">{m.projects_none_that_day()}</p>
          )}
          {selectedDay && (
            <Button
              variant="outline"
              size="sm"
              className="self-start"
              onClick={() => setSelectedDay(undefined)}
            >
              {m.upcoming_show_all()}
            </Button>
          )}
          {!selectedDay && (
            <FinishedProjects projects={finishedProjects} onDelete={setDeleteTarget} />
          )}
        </>
      )}

      <ProjectDialog
        key={`form-${formDialog.key}`}
        project={formDialog.item}
        open={formDialog.open}
        onOpenChange={formDialog.setOpen}
      />
      {moveDialog.item && (
        <MoveMoneyDialog
          key={`move-${moveDialog.key}`}
          project={moveDialog.item}
          free={free}
          open={moveDialog.open}
          onOpenChange={moveDialog.setOpen}
        />
      )}
      {finishDialog.item && (
        <FinishProjectDialog
          key={`finish-${finishDialog.key}`}
          project={finishDialog.item}
          accounts={accounts}
          categories={categories}
          open={finishDialog.open}
          onOpenChange={finishDialog.setOpen}
        />
      )}
      {shownProject && (
        <ProjectMovesSheet
          project={shownProject}
          open={movesSheet.open}
          onOpenChange={movesSheet.setOpen}
        />
      )}
      <DeleteProjectDialog
        key={deleteTarget?.id}
        project={deleteTarget}
        onClose={() => setDeleteTarget(null)}
      />
    </AppPage>
  );
}

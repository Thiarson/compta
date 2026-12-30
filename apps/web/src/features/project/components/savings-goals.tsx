import { useState } from 'react';
import { CheckIcon, EllipsisIcon, PlusIcon } from 'lucide-react';

import { Section } from '@/components/section';
import { Bar } from '@/components/ui/bar';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useAccount } from '@/features/account/account.hooks';
import { useCategories } from '@/features/category/category.hooks';
import { useMoneyPlan } from '@/features/home/hooks/use-money-plan';
import { DeleteProjectDialog } from '@/features/project/components/delete-project-dialog';
import { FinishProjectDialog } from '@/features/project/components/finish-project-dialog';
import { FinishedProjects } from '@/features/project/components/finished-projects';
import { MoveMoneyDialog } from '@/features/project/components/move-money-dialog';
import { ProjectDialog } from '@/features/project/components/project-dialog';
import { ProjectMovesSheet } from '@/features/project/components/project-moves-sheet';
import { ProjectStatus } from '@/features/project/components/project-status';
import { isReached, leftThisMonth, savedOf, totalSetAside } from '@/features/project/project.utils';
import { toIsoPeriod } from '@/features/transaction/transaction.utils';
import { useFormDialog } from '@/hooks/use-form-dialog';
import { formatCurrency } from '@/lib/utils';
import { m } from '@/paraglide/messages';

import type { Project } from '@/features/project/project.hooks';

export function SavingsGoals({ projects, month }: { projects: Project[]; month: string }) {
  const { balance, setAside } = useMoneyPlan();
  const accounts = useAccount().data ?? [];
  const categories = useCategories().data ?? [];
  const formDialog = useFormDialog<Project>();
  const moveDialog = useFormDialog<Project>();
  const finishDialog = useFormDialog<Project>();
  const movesSheet = useFormDialog<Project>();
  const [deleteTarget, setDeleteTarget] = useState<Project | null>(null);

  const open = projects.filter(({ finishedOn }) => finishedOn === null);
  const finished = projects.filter(({ finishedOn }) => finishedOn !== null);
  // the list is refetched while the sheet is open
  const shownProject = projects.find(({ id }) => id === movesSheet.item?.id);

  return (
    <Section
      title={m.savings_goals()}
      action={
        <Button variant="text" size="text" onClick={() => formDialog.show()}>
          <PlusIcon />
          {m.project_add()}
        </Button>
      }
    >
      {open.length > 0 ? (
        <>
          <p className="tabular-nums">
            <strong className="font-heading text-2xl leading-tight font-semibold">
              {formatCurrency(totalSetAside(projects))}
            </strong>{' '}
            <span className="text-muted-foreground">{m.savings_set_aside()}</span>
          </p>
          <ul aria-label={m.savings_goals()}>
            {open.map((project) => (
              <Goal
                key={project.id}
                project={project}
                month={month}
                onMove={() => moveDialog.show(project)}
                onShowMoves={() => movesSheet.show(project)}
                onFinish={() => finishDialog.show(project)}
                onEdit={() => formDialog.show(project)}
                onDelete={() => setDeleteTarget(project)}
              />
            ))}
          </ul>
        </>
      ) : (
        <p className="text-muted-foreground">{m.projects_empty_description()}</p>
      )}
      <FinishedProjects projects={finished} onDelete={setDeleteTarget} />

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
          free={balance - setAside}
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
    </Section>
  );
}

function Goal({
  project,
  month,
  onMove,
  onShowMoves,
  onFinish,
  onEdit,
  onDelete,
}: {
  project: Project;
  month: string;
  onMove: () => void;
  onShowMoves: () => void;
  onFinish: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const { name, kind, amount } = project;
  const today = new Date();
  const saved = savedOf(project);
  const isMonthly = kind === 'monthly';
  const isCurrentMonth = month === toIsoPeriod('month', today);
  // a monthly goal starts again each month
  const progress = isMonthly ? savedOf(project, month) : saved;
  const isDone = isMonthly
    ? isCurrentMonth && leftThisMonth(project, today) === 0
    : isReached(project);

  return (
    <li className="flex flex-col gap-2 border-b py-4 tabular-nums last:border-0">
      <div className="flex flex-wrap items-center gap-1">
        <h3 className="mr-auto min-w-0 truncate text-lg font-semibold max-md:basis-full">{name}</h3>
        {isReached(project) ? (
          <Button size="row" aria-label={m.project_finish_named({ name })} onClick={onFinish}>
            {m.project_finish()}
          </Button>
        ) : (
          <Button variant="outline" aria-label={m.project_move_named({ name })} onClick={onMove}>
            {m.project_move_open()}
          </Button>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger
            render={<Button variant="ghost" size="icon" aria-label={m.project_more({ name })} />}
          >
            <EllipsisIcon />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-fit">
            {isReached(project) && (
              <DropdownMenuItem onClick={onMove}>{m.project_move_open()}</DropdownMenuItem>
            )}
            <DropdownMenuItem onClick={onShowMoves}>{m.project_moves_open()}</DropdownMenuItem>
            <DropdownMenuItem onClick={onEdit}>{m.edit()}</DropdownMenuItem>
            {!isMonthly && !isReached(project) && (
              <DropdownMenuItem onClick={onFinish}>{m.project_finish()}</DropdownMenuItem>
            )}
            <DropdownMenuItem variant="destructive" onClick={onDelete}>
              {m.delete()}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <Bar
        label={
          isMonthly
            ? // the status says it for another month
              isCurrentMonth
              ? m.project_progress_month({
                  saved: formatCurrency(progress),
                  amount: formatCurrency(amount),
                })
              : undefined
            : m.project_progress({ saved: formatCurrency(saved), amount: formatCurrency(amount) })
        }
        max={amount}
        parts={[{ value: progress, className: 'bg-savings' }]}
      />
      <div className="flex flex-wrap justify-between gap-x-3 text-sm">
        <span>
          <strong className="font-semibold">{formatCurrency(saved)}</strong>{' '}
          <span className="text-muted-foreground">
            {isMonthly
              ? m.project_in_total()
              : m.project_saved_of({ amount: formatCurrency(amount) })}
          </span>
        </span>
        <span className="flex items-center gap-1.5 text-muted-foreground">
          {isDone && <CheckIcon aria-hidden="true" className="size-4 text-primary" />}
          <ProjectStatus project={project} month={month} />
        </span>
      </div>
    </li>
  );
}

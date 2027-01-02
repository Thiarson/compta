import { BadRequestError, ConflictError, NotFoundError } from '../../utils/http-error.js';

import type { Database, DbTransaction } from '@compta/db';
import type {
  CreateProjectBody,
  FinishProjectBody,
  MoveProjectMoneyBody,
  UpdateProjectBody,
} from '@compta/contracts';
import type { buildLedgerService } from '../ledger/ledger.service.js';
import type { buildProjectsRepository } from './projects.repository.js';

type LedgerService = ReturnType<typeof buildLedgerService>;
type ProjectsRepository = ReturnType<typeof buildProjectsRepository>;

const notFound = () => new NotFoundError('Project not found', 'PROJECT_NOT_FOUND');

function checkTargetDate({ kind, targetDate }: CreateProjectBody) {
  if (kind === 'monthly' && targetDate !== null) {
    throw new BadRequestError('Monthly savings have no target date');
  }
}

export function buildProjectsService(
  db: Database['db'],
  projectsRepository: ProjectsRepository,
  ledgerService: LedgerService,
) {
  async function lockProject(userId: string, projectId: string, tx: DbTransaction) {
    const openProjects = await projectsRepository.lockOpenProjects(userId, tx);
    const project = openProjects.find(({ id }) => id === projectId);
    if (!project) throw notFound();

    return project;
  }

  /** `change` is what the project gains, or loses when negative. */
  async function checkChange(userId: string, projectId: string, change: number, tx: DbTransaction) {
    if (change > 0 && change > (await projectsRepository.getFreeMoney(userId, tx))) {
      throw new ConflictError('This is more than what is free to use', 'NOT_ENOUGH_FREE_MONEY');
    }
    if (change < 0 && -change > (await projectsRepository.getSaved(projectId, tx))) {
      throw new ConflictError('This is more than what is set aside', 'PROJECT_OVERDRAWN');
    }
  }

  return {
    async getAllUserProjects(userId: string) {
      const [projects, moves] = await Promise.all([
        projectsRepository.getAllByUserId(userId),
        projectsRepository.getMovesByUserId(userId),
      ]);

      return projects.map((project) => ({
        ...project,
        moves: moves.filter(({ projectId }) => projectId === project.id),
      }));
    },

    async createProject(userId: string, data: CreateProjectBody) {
      checkTargetDate(data);

      return { ...(await projectsRepository.create(userId, data)), moves: [] };
    },

    async updateProject(userId: string, projectId: string, data: UpdateProjectBody) {
      checkTargetDate(data);

      const updated = await projectsRepository.update(projectId, userId, data);
      if (!updated) throw notFound();
    },

    async deleteProject(userId: string, projectId: string) {
      const deleted = await projectsRepository.delete(projectId, userId);
      if (!deleted) throw notFound();
    },

    async moveMoney(
      userId: string,
      projectId: string,
      { type, amount, date }: MoveProjectMoneyBody,
    ) {
      await db.transaction(async (tx) => {
        await lockProject(userId, projectId, tx);
        const signedAmount = type === 'add' ? amount : -amount;
        await checkChange(userId, projectId, signedAmount, tx);

        await projectsRepository.createMove({ userId, projectId, amount: signedAmount, date }, tx);
      });
    },

    async deleteMove(userId: string, projectId: string, moveId: string) {
      await db.transaction(async (tx) => {
        await lockProject(userId, projectId, tx);
        const move = await projectsRepository.getMove(moveId, projectId, tx);
        if (!move) throw notFound();
        await checkChange(userId, projectId, -move.amount, tx);

        await projectsRepository.deleteMove(moveId, tx);
      });
    },

    async finishProject(userId: string, projectId: string, { date, purchase }: FinishProjectBody) {
      await db.transaction(async (tx) => {
        const { name, kind } = await lockProject(userId, projectId, tx);
        if (kind === 'monthly') throw new BadRequestError('Monthly savings have no end');

        if (purchase) {
          const { accountId, categoryId, amount } = purchase;
          const lines = [{ categoryId, amount, description: null }];
          const expense = { accountId, activityId: null, lines, description: name, date };
          await ledgerService.createExpense(userId, null, expense, tx);
        }
        await projectsRepository.finish(projectId, date, tx);
      });
    },
  };
}

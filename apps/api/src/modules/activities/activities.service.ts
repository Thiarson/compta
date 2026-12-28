import { NotFoundError } from '../../utils/http-error.js';

import type { Database } from '@compta/db';
import type { CreateActivityBody } from '@compta/contracts';
import type { buildActivitiesRepository } from './activities.repository.js';

type ActivitiesRepository = ReturnType<typeof buildActivitiesRepository>;

export function buildActivitiesService(
  db: Database['db'],
  activitiesRepository: ActivitiesRepository,
) {
  return {
    async getAllUserActivities(userId: string) {
      return await activitiesRepository.getAllByUserId(userId);
    },

    async createActivity(userId: string, data: CreateActivityBody) {
      return await db.transaction(async (tx) => {
        if (
          data.parentId !== null &&
          !(await activitiesRepository.lockActiveParent(data.parentId, userId, tx))
        ) {
          throw new NotFoundError('Activity not found', 'ACTIVITY_NOT_FOUND');
        }

        return await activitiesRepository.create(userId, data, tx);
      });
    },

    async renameActivity(userId: string, activityId: string, name: string) {
      const activity = await activitiesRepository.rename(activityId, userId, name);

      if (!activity) {
        throw new NotFoundError('Activity not found', 'ACTIVITY_NOT_FOUND');
      }

      return activity;
    },

    async archiveActivity(userId: string, activityId: string) {
      await db.transaction(async (tx) => {
        const now = new Date();
        const archived = await activitiesRepository.archive(activityId, userId, now, tx);

        if (!archived) {
          throw new NotFoundError('Activity not found', 'ACTIVITY_NOT_FOUND');
        }

        await activitiesRepository.archiveChildren(activityId, userId, now, tx);
      });
    },

    async getReport(userId: string, period?: string) {
      return await activitiesRepository.getReport(userId, period);
    },
  };
}

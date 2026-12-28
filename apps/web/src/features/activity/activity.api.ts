import { apiFetch } from '@/lib/api-client';

import type {
  ActivityReportResponse,
  AllActivitiesResponse,
  CreateActivityBody,
  CreateActivityResponse,
  UpdateActivityBody,
  UpdateActivityResponse,
} from '@compta/contracts';

export const activityApi = {
  allActivities: () => apiFetch<AllActivitiesResponse>('/activities'),

  createNewActivity: (body: CreateActivityBody) =>
    apiFetch<CreateActivityResponse>('/activities', { method: 'POST', body }),

  updateActivity: (id: string, body: UpdateActivityBody) =>
    apiFetch<UpdateActivityResponse>(`/activities/${id}`, { method: 'PUT', body }),

  archiveActivity: (id: string) => apiFetch<void>(`/activities/${id}`, { method: 'DELETE' }),

  report: (period: string) =>
    apiFetch<ActivityReportResponse>(`/activities/report${period && `?period=${period}`}`),
};

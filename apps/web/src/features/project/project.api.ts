import { apiFetch } from '@/lib/api-client';

import type {
  AllProjectsResponse,
  CreateProjectBody,
  CreateProjectResponse,
  FinishProjectBody,
  MoveProjectMoneyBody,
  UpdateProjectBody,
} from '@compta/contracts';

export const projectApi = {
  allProjects: () => apiFetch<AllProjectsResponse>('/projects'),

  createProject: (body: CreateProjectBody) =>
    apiFetch<CreateProjectResponse>('/projects', { method: 'POST', body }),

  updateProject: (id: string, body: UpdateProjectBody) =>
    apiFetch<void>(`/projects/${id}`, { method: 'PUT', body }),

  deleteProject: (id: string) => apiFetch<void>(`/projects/${id}`, { method: 'DELETE' }),

  moveMoney: (id: string, body: MoveProjectMoneyBody) =>
    apiFetch<void>(`/projects/${id}/moves`, { method: 'POST', body }),

  deleteMove: (id: string, moveId: string) =>
    apiFetch<void>(`/projects/${id}/moves/${moveId}`, { method: 'DELETE' }),

  finishProject: (id: string, body: FinishProjectBody) =>
    apiFetch<void>(`/projects/${id}/finish`, { method: 'POST', body }),
};

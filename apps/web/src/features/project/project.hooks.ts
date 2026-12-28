import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { transactionKeys } from '@/features/transaction/transaction.hooks';
import { projectApi } from './project.api';

import type {
  AllProjectsResponse,
  FinishProjectBody,
  MoveProjectMoneyBody,
  UpdateProjectBody,
} from '@compta/contracts';

export type Project = AllProjectsResponse[number];

export type ProjectMove = Project['moves'][number];

const projectKeys = {
  projects: () => ['project'] as const,
};

const projectQueryOptions = queryOptions({
  queryKey: projectKeys.projects(),
  queryFn: projectApi.allProjects,
});

export function useProjects() {
  return useQuery(projectQueryOptions);
}

function useProjectMutation<Variables, Result>(
  mutationFn: (variables: Variables) => Promise<Result>,
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn,
    // also after an error: the project may have been changed from another tab
    onSettled: () => queryClient.invalidateQueries({ queryKey: projectKeys.projects() }),
  });
}

export function useCreateProject() {
  return useProjectMutation(projectApi.createProject);
}

export function useUpdateProject() {
  return useProjectMutation(({ id, body }: { id: string; body: UpdateProjectBody }) =>
    projectApi.updateProject(id, body),
  );
}

export function useDeleteProject() {
  return useProjectMutation(projectApi.deleteProject);
}

export function useMoveProjectMoney() {
  return useProjectMutation(({ id, body }: { id: string; body: MoveProjectMoneyBody }) =>
    projectApi.moveMoney(id, body),
  );
}

export function useDeleteProjectMove() {
  return useProjectMutation(({ id, moveId }: { id: string; moveId: string }) =>
    projectApi.deleteMove(id, moveId),
  );
}

export function useFinishProject() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: FinishProjectBody }) =>
      projectApi.finishProject(id, body),
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: projectKeys.projects() }),
        queryClient.invalidateQueries({ queryKey: transactionKeys.transactions() }),
      ]),
  });
}

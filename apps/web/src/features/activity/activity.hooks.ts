import {
  keepPreviousData,
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { transactionKeys } from '@/features/transaction/transaction.hooks';
import { activityApi } from './activity.api';
import { toActivityTree } from './activity.utils';

import type { AllActivitiesResponse, UpdateActivityBody } from '@compta/contracts';

export type Activity = AllActivitiesResponse[number] & { fullName: string };

const activityKeys = {
  activities: () => ['activity'] as const,
  // under the transactions, so that changing one refreshes the report
  report: (period: string) =>
    [...transactionKeys.transactions(), 'activity-report', period] as const,
};

const activityQueryOptions = queryOptions({
  queryKey: activityKeys.activities(),
  queryFn: activityApi.allActivities,
  select: toActivityTree,
});

// Archived activities are included: past transactions keep them.
export function useActivities() {
  return useQuery(activityQueryOptions);
}

// The app then puts the result of each activity first.
export function useIsBusiness() {
  return (useActivities().data ?? []).some(({ isArchived }) => !isArchived);
}

// `period` is a year, a month, or empty for everything.
export function useActivityReport(period: string) {
  return useQuery({
    queryKey: activityKeys.report(period),
    queryFn: () => activityApi.report(period),
    // keeps the opened activities open while another period loads
    placeholderData: keepPreviousData,
  });
}

export function useCreateActivity() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: activityApi.createNewActivity,
    // returned so the mutation stays pending until the list is refetched
    onSuccess: () => queryClient.invalidateQueries({ queryKey: activityKeys.activities() }),
  });
}

export function useUpdateActivity() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: UpdateActivityBody }) =>
      activityApi.updateActivity(id, body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: activityKeys.activities() }),
  });
}

export function useArchiveActivity() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: activityApi.archiveActivity,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: activityKeys.activities() }),
  });
}

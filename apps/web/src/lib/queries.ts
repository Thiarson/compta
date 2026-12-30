import type { UseQueryResult } from '@tanstack/react-query';

export function combineQueries(...queries: UseQueryResult<unknown>[]) {
  return {
    isPending: queries.some((query) => query.isPending),
    isError: queries.some((query) => query.isError),
    retry: () => {
      for (const query of queries) if (query.isError) query.refetch();
    },
  };
}

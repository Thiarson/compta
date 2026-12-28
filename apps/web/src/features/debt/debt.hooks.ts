import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { transactionKeys } from '@/features/transaction/transaction.hooks';
import { debtApi } from './debt.api';

import type {
  AllDebtsResponse,
  CreateLoanBody,
  CreatePaidForMeBody,
  RepayDebtBody,
  UpdateDebtBody,
} from '@compta/contracts';

export type Debt = AllDebtsResponse[number];

export type Repayment = Debt['repayments'][number];

export type DebtInput = CreateLoanBody | (CreatePaidForMeBody & { kind: 'paid_for_me' });

const debtKeys = {
  debts: () => ['debt'] as const,
};

const debtQueryOptions = queryOptions({
  queryKey: debtKeys.debts(),
  queryFn: debtApi.allDebts,
});

export function useDebts() {
  return useQuery(debtQueryOptions);
}

function useDebtMutation<Variables, Result>(mutationFn: (variables: Variables) => Promise<Result>) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn,
    // also after an error: the debt may have been changed from another tab
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: debtKeys.debts() }),
        queryClient.invalidateQueries({ queryKey: transactionKeys.transactions() }),
      ]),
  });
}

export function useCreateDebt() {
  return useDebtMutation((body: DebtInput) =>
    body.kind === 'paid_for_me' ? debtApi.createPaidForMe(body) : debtApi.createLoan(body),
  );
}

export function useUpdateDebt() {
  return useDebtMutation(({ id, body }: { id: string; body: UpdateDebtBody }) =>
    debtApi.updateDebt(id, body),
  );
}

export function useDeleteDebt() {
  return useDebtMutation(debtApi.deleteDebt);
}

export function useRepayDebt() {
  return useDebtMutation(({ id, body }: { id: string; body: RepayDebtBody }) =>
    debtApi.repay(id, body),
  );
}

export function useDeleteRepayment() {
  return useDebtMutation(({ id, repaymentId }: { id: string; repaymentId: string }) =>
    debtApi.deleteRepayment(id, repaymentId),
  );
}

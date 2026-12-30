import { useDeleteTransaction, type Transaction } from '@/features/transaction/transaction.hooks';

export function useDeleteTransactionConfirmation({
  transaction,
  onOpenChange,
}: {
  transaction: Transaction | null;
  onOpenChange: (open: boolean) => void;
}) {
  const { mutateAsync, error, isPending } = useDeleteTransaction();

  async function handleConfirm() {
    if (!transaction) return;

    try {
      await mutateAsync(transaction.id);
      onOpenChange(false);
    } catch {
      // surfaced via `error` below
    }
  }

  return { handleConfirm, error, isPending };
}

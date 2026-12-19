import { useExportWorkbook } from '@/features/transaction/transaction.hooks';
import { toastApiError } from '@/lib/api-error';

export function useExportTransactions() {
  const { mutate, isPending } = useExportWorkbook();

  function handleExport() {
    mutate(undefined, { onError: toastApiError });
  }

  return { handleExport, isExporting: isPending };
}

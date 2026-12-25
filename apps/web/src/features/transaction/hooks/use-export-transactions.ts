import { toast } from 'sonner';

import { useExportWorkbook } from '@/features/transaction/transaction.hooks';
import { toastApiError } from '@/lib/api-error';
import { m } from '@/paraglide/messages';

export function useExportTransactions() {
  const { mutateAsync, isPending } = useExportWorkbook();

  // The menu closes on click, so a toast is the only sign that the export is running.
  async function handleExport() {
    const toastId = toast.loading(m.export_preparing());
    try {
      await mutateAsync();
      toast.success(m.export_done(), { id: toastId });
    } catch (error) {
      toast.dismiss(toastId);
      toastApiError(error);
    }
  }

  return { handleExport, isExporting: isPending };
}

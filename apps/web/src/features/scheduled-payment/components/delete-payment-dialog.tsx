import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { FieldError } from '@/components/ui/field';
import {
  useDeleteScheduledPayment,
  type ScheduledPayment,
} from '@/features/scheduled-payment/scheduled-payment.hooks';
import { errorMessage } from '@/lib/api-error';
import { m } from '@/paraglide/messages';

export function DeletePaymentDialog({
  payment,
  onClose,
}: {
  payment: ScheduledPayment | null;
  onClose: () => void;
}) {
  const { mutate, error, isPending } = useDeleteScheduledPayment();

  return (
    <AlertDialog open={payment !== null} onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {m.payment_delete_title({ name: payment?.name ?? '' })}
          </AlertDialogTitle>
          <AlertDialogDescription>{m.payment_delete_description()}</AlertDialogDescription>
        </AlertDialogHeader>
        {error && <FieldError>{errorMessage(error)}</FieldError>}
        <AlertDialogFooter>
          <Button variant="outline" onClick={onClose}>
            {m.cancel()}
          </Button>
          <Button
            variant="destructive"
            onClick={() => payment && mutate(payment.id, { onSuccess: onClose })}
            disabled={isPending}
          >
            {isPending ? m.deleting() : m.delete()}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

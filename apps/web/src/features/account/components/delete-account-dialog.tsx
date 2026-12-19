import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useDeleteAccountConfirmation } from '@/features/account/hooks/use-delete-account-confirmation';

import type { Account } from '@/features/account/account.hooks';

export function DeleteAccountDialog({
  account,
  onOpenChange,
  onDeleted,
}: {
  account: Account | null;
  onOpenChange: (open: boolean) => void;
  onDeleted: (accountId: string) => void;
}) {
  const {
    confirmText,
    setConfirmText,
    isConfirmed,
    handleConfirm,
    handleKeyDown,
    error,
    isPending,
  } = useDeleteAccountConfirmation({ account, onOpenChange, onDeleted });

  return (
    <AlertDialog open={account !== null} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete {account?.category}?</AlertDialogTitle>
          <AlertDialogDescription>
            This will remove this account and all of its transactions. This action cannot be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <Field>
          <FieldLabel htmlFor="delete-account-confirm">
            Type <span className="font-medium text-foreground">{account?.category}</span> to confirm
          </FieldLabel>
          <Input
            id="delete-account-confirm"
            autoFocus
            autoComplete="off"
            value={confirmText}
            onChange={(event) => setConfirmText(event.target.value)}
            onKeyDown={handleKeyDown}
          />
        </Field>
        {error && <FieldError>{error.message}</FieldError>}
        <AlertDialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={handleConfirm}
            disabled={!isConfirmed || isPending}
          >
            {isPending ? 'Deleting...' : 'Delete account'}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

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
import { ParaglideMessage } from '@inlang/paraglide-js-react';
import { Strong } from '@/components/strong';
import { errorMessage } from '@/lib/api-error';
import { m } from '@/paraglide/messages';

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
  const name = account?.category ?? '';

  return (
    <AlertDialog open={account !== null} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{m.account_delete_title({ name })}</AlertDialogTitle>
          <AlertDialogDescription>{m.account_delete_description()}</AlertDialogDescription>
        </AlertDialogHeader>
        <Field>
          <FieldLabel htmlFor="delete-account-confirm">
            <ParaglideMessage
              message={m.account_delete_confirm}
              inputs={{ name }}
              markup={{ strong: Strong }}
            />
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
        {error && <FieldError>{errorMessage(error)}</FieldError>}
        <AlertDialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {m.cancel()}
          </Button>
          <Button
            variant="destructive"
            onClick={handleConfirm}
            disabled={!isConfirmed || isPending}
          >
            {isPending ? m.deleting() : m.account_delete()}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

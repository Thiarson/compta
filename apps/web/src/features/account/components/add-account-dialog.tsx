import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useAddAccountForm } from '@/features/account/hooks/use-add-account-form';
import { errorMessage } from '@/lib/api-error';
import { m } from '@/paraglide/messages';

export function AddAccountDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (accountId: string) => void;
}) {
  const { category, setCategory, showNameError, handleSubmit, error, isPending } =
    useAddAccountForm({ onOpenChange, onCreated });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form onSubmit={handleSubmit} noValidate>
          <DialogHeader>
            <DialogTitle>{m.account_add()}</DialogTitle>
            <DialogDescription>{m.account_add_description()}</DialogDescription>
          </DialogHeader>
          <Field className="mt-4">
            <FieldLabel htmlFor="account-category">{m.account_name()}</FieldLabel>
            <Input
              id="account-category"
              autoFocus
              placeholder={m.account_name_placeholder()}
              required
              maxLength={50}
              value={category}
              onChange={(event) => setCategory(event.target.value)}
              aria-invalid={showNameError}
            />
            {showNameError && <FieldError>{m.invalid_account_name_short()}</FieldError>}
            {error && <FieldError>{errorMessage(error)}</FieldError>}
          </Field>
          <DialogFooter showCloseButton>
            <Button type="submit" disabled={isPending}>
              {isPending ? m.account_creating() : m.account_create()}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

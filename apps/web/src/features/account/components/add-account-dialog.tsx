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
            <DialogTitle>Add account</DialogTitle>
            <DialogDescription>Give your new account a name.</DialogDescription>
          </DialogHeader>
          <Field className="mt-4">
            <FieldLabel htmlFor="account-category">Account name</FieldLabel>
            <Input
              id="account-category"
              autoFocus
              placeholder="Business"
              required
              maxLength={50}
              value={category}
              onChange={(event) => setCategory(event.target.value)}
              aria-invalid={showNameError}
            />
            {showNameError && <FieldError>Account name must be at least 2 characters</FieldError>}
            {error && <FieldError>{error.message}</FieldError>}
          </Field>
          <DialogFooter showCloseButton>
            <Button type="submit" disabled={isPending}>
              {isPending ? 'Creating...' : 'Create account'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

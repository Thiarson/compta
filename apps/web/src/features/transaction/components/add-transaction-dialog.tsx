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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useAddTransactionForm } from '@/features/transaction/hooks/use-add-transaction-form';

import type { TransactionType } from '@/features/transaction/transaction.hooks';
import type { AddTransactionBody } from '@compta/contracts';

export function AddTransactionDialog({
  open,
  onOpenChange,
  defaultAccountId,
  onSubmit,
  defaultDate,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultAccountId: string;
  onSubmit: (input: AddTransactionBody) => void;
  defaultDate?: string;
}) {
  const {
    type,
    setType,
    amount,
    setAmount,
    description,
    setDescription,
    showAmountError,
    isSubmitDisabled,
    handleSubmit,
  } = useAddTransactionForm({ open, onOpenChange, defaultAccountId, onSubmit, defaultDate });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>Add transaction</DialogTitle>
            <DialogDescription>Record a new income or expense.</DialogDescription>
          </DialogHeader>

          <Field>
            <FieldLabel htmlFor="transaction-type">Type</FieldLabel>
            <Select value={type} onValueChange={(value) => setType(value as TransactionType)}>
              <SelectTrigger id="transaction-type" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="income">Income</SelectItem>
                <SelectItem value="expense">Expense</SelectItem>
              </SelectContent>
            </Select>
          </Field>

          <Field>
            <FieldLabel htmlFor="transaction-amount">Amount (Ar)</FieldLabel>
            <Input
              id="transaction-amount"
              type="number"
              inputMode="decimal"
              min={1}
              step={1}
              placeholder="0"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              aria-invalid={showAmountError}
            />
            {showAmountError && <FieldError>Amount must be greater than 0</FieldError>}
          </Field>

          <Field>
            <FieldLabel htmlFor="transaction-description">Description</FieldLabel>
            <Input
              id="transaction-description"
              placeholder={type === 'income' ? 'Salary' : 'Groceries'}
              maxLength={200}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
            />
          </Field>

          <DialogFooter showCloseButton>
            <Button type="submit" disabled={isSubmitDisabled}>
              Add transaction
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
